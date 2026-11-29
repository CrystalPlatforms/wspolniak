// SPDX-License-Identifier: AGPL-3.0-or-later
import { QueryClient } from "@tanstack/react-query";
import { postKeys } from "@/api/posts";
import type { ExistingVideo, PendingVideo } from "@/components/app/composer/composer-rules";
import type { PostVideoEntry } from "@/db/posts/schema";
import { MAX_DESCRIPTION_LENGTH } from "@/db/posts/schema";
import { compressImage } from "@/images/compress";
import { type ImageUploadProgress, UploadFlowError } from "@/images/upload";
import { FakeXHR } from "@/test/fake-xhr";
import {
	createPost,
	PUBLISH_BAR_DURATION_MS,
	type PublishPostInput,
	runPublishFlow,
	uploadPostFiles,
	uploadVideoPlan,
	VideoNotConnectedError,
} from "./use-publish-post";

vi.mock("@/images/compress", () => ({
	compressImage: vi.fn(),
}));

function makeQueryClient() {
	return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function makeInput(overrides: Partial<PublishPostInput> = {}): PublishPostInput {
	return {
		description: "Cześć",
		files: [],
		pendingVideos: [],
		mentions: [],
		...overrides,
	};
}

/** Wideo z kompozytora (PendingVideo) — kafelkowe pola key/preview są tu nieistotne. */
function pendingVideo(file: File, title: string): PendingVideo {
	return { kind: "pending", key: `vid-${title}`, file, title, preview: "" };
}

function existingVideo(entry: PostVideoEntry): ExistingVideo {
	return { kind: "existing", key: entry.youtubeVideoId, entry };
}

afterEach(() => {
	vi.useRealTimers();
	FakeXHR.instances = [];
});

describe("runPublishFlow", () => {
	it("szybki publish: create → refetch → odczekanie do pełnego paska (7s) → navigate", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(0);

		const qc = makeQueryClient();
		const refetchSpy = vi.spyOn(qc, "refetchQueries").mockResolvedValue(undefined);
		const navigate = vi.fn().mockResolvedValue(undefined);
		const createPostFn = vi.fn().mockResolvedValue(undefined);

		const flow = runPublishFlow({
			input: makeInput(),
			navigate,
			queryClient: qc,
			createPostFn,
			startedAt: 0,
		});

		// create + refetch resolve natychmiast (mocki); flow czeka na setTimeout(7000).
		await vi.advanceTimersByTimeAsync(PUBLISH_BAR_DURATION_MS - 1);
		expect(navigate).not.toHaveBeenCalled(); // pasek jeszcze niepełny — nie nawigujemy

		await vi.advanceTimersByTimeAsync(1);
		await flow;

		expect(refetchSpy).toHaveBeenCalledWith({ queryKey: postKeys.feed() });
		expect(refetchSpy).toHaveBeenCalledBefore(navigate);
		// Brak wideo → navigate bez flagi videoPublished.
		expect(navigate).toHaveBeenCalledWith({ to: "/app" });
	});

	it("powolny publish (>czasu paska): nie czeka dodatkowo, navigate od razu (pasek już pełny)", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(PUBLISH_BAR_DURATION_MS + 1000); // "teraz" = 8s

		const qc = makeQueryClient();
		vi.spyOn(qc, "refetchQueries").mockResolvedValue(undefined);
		const navigate = vi.fn().mockResolvedValue(undefined);

		await runPublishFlow({
			input: makeInput(),
			navigate,
			queryClient: qc,
			createPostFn: vi.fn().mockResolvedValue(undefined),
			startedAt: 0, // start przy 0, "publish" trwał 8s → pasek pełny od 7s
		});

		expect(navigate).toHaveBeenCalledWith({ to: "/app" }); // bez dodatkowego setTimeout
	});

	it("gdy createPost odrzuca: rzuca, refetch i navigate nie wołane", async () => {
		const qc = makeQueryClient();
		const refetchSpy = vi.spyOn(qc, "refetchQueries").mockResolvedValue(undefined);
		const navigate = vi.fn();
		const createPostFn = vi.fn().mockRejectedValue(new Error("upload nie powiódł się"));

		await expect(
			runPublishFlow({
				input: makeInput(),
				navigate,
				queryClient: qc,
				createPostFn,
				startedAt: 0,
			}),
		).rejects.toThrow("upload nie powiódł się");

		expect(refetchSpy).not.toHaveBeenCalled();
		expect(navigate).not.toHaveBeenCalled();
	});

	it("post z wideo: uploady (session→chunks→confirm) idą przed createPost, wpis videos osadzony w payloadzie", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(0);

		const qc = makeQueryClient();
		vi.spyOn(qc, "refetchQueries").mockResolvedValue(undefined);
		const navigate = vi.fn().mockResolvedValue(undefined);
		const createPostFn = vi.fn().mockResolvedValue(undefined);

		const file = new File([new Uint8Array(10)], "clip.mp4", { type: "video/mp4" });
		const flow = runPublishFlow({
			input: makeInput({
				pendingVideos: [pendingVideo(file, "Klip")],
			}),
			navigate,
			queryClient: qc,
			createPostFn,
			startedAt: 0,
			uploadVideoFn: vi.fn(async () => ({
				youtubeVideoId: "yt-abc",
				thumbnailUrl: "https://i.ytimg.com/vi/yt-abc/default.jpg",
			})),
		});
		// flow czeka na pełny pasek (setTimeout 7s) — przyspieszamy zegar i domykamy.
		await vi.advanceTimersByTimeAsync(PUBLISH_BAR_DURATION_MS);
		await flow;

		// createPost dostał wpis videos osadzony w payloadzie (kolejność = kolejność pending).
		expect(createPostFn).toHaveBeenCalledWith(
			expect.objectContaining({
				videos: [
					{
						youtubeVideoId: "yt-abc",
						title: "Klip",
						thumbnailUrl: "https://i.ytimg.com/vi/yt-abc/default.jpg",
					},
				],
			}),
		);
		// Post z wideo → navigate z flagą videoPublished (toast na feedzie).
		expect(navigate).toHaveBeenCalledWith({
			to: "/app",
			search: { videoPublished: true },
		});
	});

	it("wiele wideo: uploady idą sekwencyjnie z per-wideo postępem („Wideo 1/2 — x%”)", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(0);

		const qc = makeQueryClient();
		vi.spyOn(qc, "refetchQueries").mockResolvedValue(undefined);
		const navigate = vi.fn().mockResolvedValue(undefined);

		const progressEvents: { videoIndex: number; total: number; percent: number }[] = [];
		const fileA = new File([new Uint8Array(5)], "a.mp4", { type: "video/mp4" });
		const fileB = new File([new Uint8Array(5)], "b.mp4", { type: "video/mp4" });

		// Kolejność resolve śledzi, że upload B startuje DOPIERO po resolve A (sekwencyjnie).
		const calls: string[] = [];
		const uploadVideoFn = vi.fn(
			async (
				input: { title: string },
				onProgress: (p: { uploadedBytes: number; totalBytes: number }) => void,
			) => {
				calls.push(`start:${input.title}`);
				await Promise.resolve();
				onProgress({ uploadedBytes: 5, totalBytes: 5 }); // 100%
				calls.push(`end:${input.title}`);
				return {
					youtubeVideoId: `yt-${input.title}`,
					thumbnailUrl: `https://i.ytimg.com/vi/yt-${input.title}/default.jpg`,
				};
			},
		);

		const flow = runPublishFlow({
			input: makeInput({
				pendingVideos: [pendingVideo(fileA, "A"), pendingVideo(fileB, "B")],
			}),
			navigate,
			queryClient: qc,
			createPostFn: vi.fn().mockResolvedValue(undefined),
			startedAt: 0,
			onUploadProgress: (p) => progressEvents.push(p),
			uploadVideoFn: uploadVideoFn as never,
		});
		await vi.advanceTimersByTimeAsync(PUBLISH_BAR_DURATION_MS);
		await flow;

		expect(calls).toEqual(["start:A", "end:A", "start:B", "end:B"]);
		// Per-wideo postęp: ostatnie zdarzenie per wideo = 100%.
		const lastA = progressEvents.filter((p) => p.videoIndex === 0).at(-1);
		const lastB = progressEvents.filter((p) => p.videoIndex === 1).at(-1);
		expect(lastA).toEqual({ videoIndex: 0, total: 2, percent: 100 });
		expect(lastB).toEqual({ videoIndex: 1, total: 2, percent: 100 });
	});

	it("przekazuje onSlowUpload → onSlowLink: wolne łącze z przepustowości ostrzega UI (issue #203)", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(0);
		try {
			vi.mocked(compressImage).mockImplementation(async (file) => file); // passthrough
			vi.stubGlobal(
				"fetch",
				vi.fn(async (url: string) => {
					if (url.endsWith("/api/app/images/upload-urls")) {
						return {
							ok: true,
							status: 200,
							json: async () => ({
								data: [{ cfImageId: "cf-1", uploadURL: "https://upload/cf-1" }],
							}),
						};
					}
					if (url.endsWith("/api/app/posts")) {
						return { ok: true, status: 200, json: async () => ({ id: "post-1" }) };
					}
					throw new Error(`unexpected fetch: ${url}`);
				}),
			);
			vi.stubGlobal("XMLHttpRequest", FakeXHR);

			const slowCalls: string[] = [];
			const navigate = vi.fn().mockResolvedValue(undefined);
			const flow = runPublishFlow({
				input: makeInput({ files: [new File(["x"], "1.jpg", { type: "image/jpeg" })] }),
				navigate,
				queryClient: makeQueryClient(),
				startedAt: 0,
				onSlowUpload: (fileName) => slowCalls.push(fileName),
			});

			await vi.advanceTimersByTimeAsync(0); // XHR utworzony
			FakeXHR.instances[0]?.progress(150_000, 2_000_000); // t=0 — start pomiaru
			await vi.advanceTimersByTimeAsync(2_500);
			FakeXHR.instances[0]?.progress(100_000, 2_000_000); // 40 KB/s < 100 → wolne
			expect(slowCalls).toEqual(["1.jpg"]);

			FakeXHR.instances[0]?.respond(200);
			await vi.advanceTimersByTimeAsync(PUBLISH_BAR_DURATION_MS);
			await flow;
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it("postęp zdjęć: onImageProgress z realnych bajtów — „Zdjęcie i/N — x%” (issue #203)", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(0);
		try {
			vi.mocked(compressImage).mockImplementation(async (file) => file); // passthrough
			vi.stubGlobal(
				"fetch",
				vi.fn(async (url: string, init?: RequestInit) => {
					if (url.endsWith("/api/app/images/upload-urls")) {
						const body = JSON.parse(String(init?.body)) as { count: number };
						return {
							ok: true,
							status: 200,
							json: async () => ({
								data: Array.from({ length: body.count }, (_, i) => ({
									cfImageId: `cf-${i + 1}`,
									uploadURL: `https://upload/cf-${i + 1}`,
								})),
							}),
						};
					}
					if (url.endsWith("/api/app/posts")) {
						return { ok: true, status: 200, json: async () => ({ id: "post-1" }) };
					}
					throw new Error(`unexpected fetch: ${url}`);
				}),
			);
			vi.stubGlobal("XMLHttpRequest", FakeXHR);

			const progress: ImageUploadProgress[] = [];
			const navigate = vi.fn().mockResolvedValue(undefined);
			const flow = runPublishFlow({
				input: makeInput({
					files: [
						new File(["x"], "1.jpg", { type: "image/jpeg" }),
						new File(["y"], "2.jpg", { type: "image/jpeg" }),
					],
				}),
				navigate,
				queryClient: makeQueryClient(),
				startedAt: 0,
				onImageProgress: (p) => progress.push(p),
			});

			await vi.advanceTimersByTimeAsync(0); // oba XHR-y w locie (concurrency 2)
			const byUrl = (suffix: string): FakeXHR | undefined =>
				FakeXHR.instances.find((x) => x.url.endsWith(suffix));
			byUrl("cf-1")?.progress(0, 100);
			byUrl("cf-1")?.progress(50, 100);
			byUrl("cf-2")?.progress(100, 100);
			for (const x of FakeXHR.instances) x.respond(200);
			for (const x of FakeXHR.instances) x.respond(200);
			await vi.advanceTimersByTimeAsync(PUBLISH_BAR_DURATION_MS);
			await flow;

			expect(progress.at(-1)).toEqual({ fileName: "2.jpg", fileIndex: 1, total: 2, percent: 100 });
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it("błąd uploadu wideo: rzuca (formularz zostaje z tekstem i listą wideo), post nie powstaje", async () => {
		const qc = makeQueryClient();
		const refetchSpy = vi.spyOn(qc, "refetchQueries").mockResolvedValue(undefined);
		const navigate = vi.fn().mockResolvedValue(undefined);
		const createPostFn = vi.fn().mockResolvedValue(undefined);

		const file = new File([new Uint8Array(10)], "clip.mp4", { type: "video/mp4" });

		await expect(
			runPublishFlow({
				input: makeInput({ pendingVideos: [pendingVideo(file, "Klip")] }),
				navigate,
				queryClient: qc,
				createPostFn,
				startedAt: 0,
				uploadVideoFn: vi.fn(async () => {
					throw new Error("Błąd uploadu (500)");
				}),
			}),
		).rejects.toThrow("Błąd uploadu (500)");

		// Post NIE powstaje po nieudanym uploadzie (kompozytor zostaje nietknięty).
		expect(createPostFn).not.toHaveBeenCalled();
		expect(refetchSpy).not.toHaveBeenCalled();
		expect(navigate).not.toHaveBeenCalled();
	});

	it("503 z upload-session (YouTube niepołączony) → VideoNotConnectedError", async () => {
		const qc = makeQueryClient();
		vi.spyOn(qc, "refetchQueries").mockResolvedValue(undefined);
		const navigate = vi.fn().mockResolvedValue(undefined);

		const file = new File([new Uint8Array(10)], "clip.mp4", { type: "video/mp4" });

		await expect(
			runPublishFlow({
				input: makeInput({ pendingVideos: [pendingVideo(file, "Klip")] }),
				navigate,
				queryClient: qc,
				createPostFn: vi.fn(),
				startedAt: 0,
				uploadVideoFn: vi.fn(async () => {
					throw new VideoUploadHttpError("Najpierw połącz kanał YouTube", 503);
				}),
			}),
		).rejects.toBeInstanceOf(VideoNotConnectedError);
	});
});

// Potrzebny w teście 503 — import PO vi.mockach (klasa z use-video-upload).
import { VideoUploadHttpError } from "@/components/video/use-video-upload";

describe("createPost", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	function stubFetch(pairsFor: (count: number) => { cfImageId: string; uploadURL: string }[]) {
		const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
			if (url.endsWith("/api/app/images/upload-urls")) {
				const body = JSON.parse(String(init?.body)) as { count: number };
				return { ok: true, status: 200, json: async () => ({ data: pairsFor(body.count) }) };
			}
			// upload pliku idzie przez XHR (issue #203) - fetch nie powinien wolac:
			if (url.startsWith("https://upload/")) {
				throw new Error(`upload should use XHR, got fetch: ${url}`);
			}
			if (url.endsWith("/api/app/posts")) {
				return { ok: true, status: 200, json: async () => ({ id: "post-1" }) };
			}
			throw new Error(`unexpected fetch: ${url}`);
		});
		vi.stubGlobal("fetch", fetchMock);
		return fetchMock;
	}

	it("wydaje DOKŁADNIE JEDEN batch upload-URL request dla N plików (bez single /upload-url)", async () => {
		vi.mocked(compressImage).mockImplementation(async (file) => file); // passthrough
		const fetchMock = stubFetch((count) =>
			Array.from({ length: count }, (_, i) => ({
				cfImageId: `cf-${i + 1}`,
				uploadURL: `https://upload/cf-${i + 1}`,
			})),
		);

		const files = [
			new File(["a"], "1.jpg", { type: "image/jpeg" }),
			new File(["b"], "2.jpg", { type: "image/jpeg" }),
		];

		vi.stubGlobal("XMLHttpRequest", FakeXHR);
		const promise = createPost({ description: "hi", files, pendingVideos: [], mentions: [] });
		await vi.waitFor(() => expect(FakeXHR.instances).toHaveLength(2));
		for (const x of FakeXHR.instances) x.respond(200);
		await promise;

		const calls = fetchMock.mock.calls.map(([u]) => String(u));

		// single endpoint nigdy niewołany
		expect(calls.filter((u) => u.endsWith("/api/app/images/upload-url"))).toHaveLength(0);
		// dokładnie jeden batch
		const batchCalls = fetchMock.mock.calls.filter(([u]) =>
			String(u).endsWith("/api/app/images/upload-urls"),
		);
		expect(batchCalls).toHaveLength(1);
		expect(JSON.parse(String(batchCalls[0]?.[1]?.body))).toEqual({ count: 2 });

		// N uploadów do CF przez XHR (nie fetch)
		expect(FakeXHR.instances).toHaveLength(2);
		expect(FakeXHR.instances.every((x) => x.method === "POST")).toBe(true);

		// POST /posts z cfImageId w kolejności plików
		const postsCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/api/app/posts"));
		expect(postsCalls).toHaveLength(1);
		const postsBody = JSON.parse(String(postsCalls[0]?.[1]?.body)) as { cfImageIds: string[] };
		expect(postsBody.cfImageIds).toEqual(["cf-1", "cf-2"]);
	});

	it("pomija upload-urls całkowicie, gdy nie ma plików (samo POST /posts)", async () => {
		const fetchMock = stubFetch(() => []);

		await createPost({ description: "brak zdjęć", files: [], pendingVideos: [], mentions: [] });

		const calls = fetchMock.mock.calls.map(([u]) => String(u));
		expect(calls.filter((u) => u.endsWith("/api/app/images/upload-urls"))).toHaveLength(0);
		expect(calls.filter((u) => u.endsWith("/api/app/posts"))).toHaveLength(1);
	});

	it("POST /posts z wideo: videos osadzone w ciele żądania (#194)", async () => {
		const fetchMock = stubFetch(() => []);

		await createPost({
			description: "z wideo",
			files: [],
			pendingVideos: [],
			mentions: [],
			videos: [{ youtubeVideoId: "yt-1", title: "Klip", thumbnailUrl: "https://t/1" }],
		});

		const postsCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/api/app/posts"));
		const postsBody = JSON.parse(String(postsCalls[0]?.[1]?.body)) as { videos: unknown[] };
		expect(postsBody.videos).toEqual([
			{ youtubeVideoId: "yt-1", title: "Klip", thumbnailUrl: "https://t/1" },
		]);
	});

	it("awaria sieci przy tworzeniu posta → UploadFlowError (network, step create-post), nie 'Load failed'", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => {
				throw new TypeError("Load failed");
			}),
		);

		const error = await createPost({
			description: "tekst",
			files: [],
			pendingVideos: [],
			mentions: [],
		}).catch((e: unknown) => e);

		expect(error).toBeInstanceOf(UploadFlowError);
		const flowError = error as UploadFlowError;
		expect(flowError.step).toBe("create-post");
		expect(flowError.kind).toBe("network");
		expect(flowError.message).toContain("sprawdź połączenie");
		expect(flowError.message).not.toContain("Load failed");
	});

	it("HTTP 400 z serwera → komunikat serwera + detail ze statusem i błędami pól", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({
				ok: false,
				status: 400,
				json: async () => ({
					error: "Validation failed",
					details: {
						fieldErrors: { description: ["Too big: expected string to have <=2000 characters"] },
					},
				}),
			})),
		);

		const error = await createPost({
			description: "niepoprawny",
			files: [],
			pendingVideos: [],
			mentions: [],
		}).catch((e: unknown) => e);

		expect(error).toBeInstanceOf(UploadFlowError);
		const flowError = error as UploadFlowError;
		expect(flowError.kind).toBe("http");
		// Generyczne "Validation failed" zostaje przepisane na polski komunikat;
		// surowa treść serwera ląduje w detailu (diagnostyka).
		expect(flowError.message).toBe("Nie udało się utworzyć posta");
		expect(flowError.detail).toBe(
			"HTTP 400 — Validation failed — description: Too big: expected string to have <=2000 characters",
		);
	});

	it("HTTP 429 (dzienny limit) → komunikat serwera, bez przepisywania limitu na kliencie", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({
				ok: false,
				status: 429,
				json: async () => ({ error: "Osiągnięto dzienny limit postów (50)" }),
			})),
		);

		const error = await createPost({
			description: "kolejny post",
			files: [],
			pendingVideos: [],
			mentions: [],
		}).catch((e: unknown) => e);

		expect(error).toBeInstanceOf(UploadFlowError);
		const flowError = error as UploadFlowError;
		expect(flowError.kind).toBe("http");
		expect(flowError.message).toBe("Osiągnięto dzienny limit postów (50)");
		expect(flowError.detail).toContain("HTTP 429");
	});

	it("opis dłuższy niż MAX_DESCRIPTION_LENGTH odrzucany przed wysłaniem czegokolwiek", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);

		const error = await createPost({
			description: "a".repeat(MAX_DESCRIPTION_LENGTH + 1),
			files: [],
			pendingVideos: [],
			mentions: [],
		}).catch((e: unknown) => e);

		expect(error).toBeInstanceOf(UploadFlowError);
		const flowError = error as UploadFlowError;
		expect(flowError.step).toBe("create-post");
		expect(flowError.message).toBe(
			`Tekst posta jest za długi — limit to ${MAX_DESCRIPTION_LENGTH} znaków (wpisanych: ${
				MAX_DESCRIPTION_LENGTH + 1
			})`,
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe("uploadPostFiles", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const file = new File(["abc"], "dokument.pdf", { type: "application/pdf" });
	const uploaded = { key: "k-1", name: "dokument.pdf", size: 3, mimeType: "application/pdf" };

	it("wysyła multipart POST z jednym plikiem i zwraca metadane z serwera", async () => {
		const inits: RequestInit[] = [];
		vi.stubGlobal(
			"fetch",
			vi.fn(async (_url: string, init?: RequestInit) => {
				inits.push(init ?? {});
				return { ok: true, status: 201, json: async () => ({ data: uploaded }) };
			}),
		);

		await expect(uploadPostFiles([file])).resolves.toEqual([uploaded]);

		expect(inits).toHaveLength(1);
		expect(inits[0]?.method).toBe("POST");
		const sent = (inits[0]?.body as FormData).get("file");
		expect(sent).toBeInstanceOf(File);
		expect(sent).toMatchObject({ name: "dokument.pdf", size: 3, type: "application/pdf" });
	});

	it("odpowiedź nie-OK → UploadFlowError (http, create-post) ze statusem i przyczyną serwera", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({
				ok: false,
				status: 400,
				json: async () => ({ error: "Plik przekracza limit 19 MB" }),
			})),
		);

		const error = await uploadPostFiles([file]).catch((e: unknown) => e);

		expect(error).toBeInstanceOf(UploadFlowError);
		expect(error).toMatchObject({
			step: "create-post",
			kind: "http",
			message: "Nie udało się wysłać plików",
			detail: "HTTP 400 — Plik przekracza limit 19 MB",
		});
	});
});

describe("uploadVideoPlan (F3 #197)", () => {
	it("passes existing through 1:1, uploads pending, preserves plan order", async () => {
		const progress: { videoIndex: number; total: number; percent: number }[] = [];
		const plan: Parameters<typeof uploadVideoPlan>[0] = [
			existingVideo({ youtubeVideoId: "yt-a", title: "A", thumbnailUrl: "https://t/a" }),
			pendingVideo(new File([new Uint8Array(5)], "b.mp4", { type: "video/mp4" }), "B"),
			existingVideo({ youtubeVideoId: "yt-c", title: "C", thumbnailUrl: "https://t/c" }),
		];

		const entries = await uploadVideoPlan(
			plan,
			(p) => progress.push(p),
			vi.fn(async (_input, onProgress) => {
				onProgress?.({ uploadedBytes: 5, totalBytes: 5 });
				return { youtubeVideoId: "yt-b", thumbnailUrl: "https://t/b" };
			}) as never,
		);

		// Kolejność planu zachowana: existing → uploaded pending → existing.
		expect(entries).toEqual([
			{ youtubeVideoId: "yt-a", title: "A", thumbnailUrl: "https://t/a" },
			{ youtubeVideoId: "yt-b", title: "B", thumbnailUrl: "https://t/b" },
			{ youtubeVideoId: "yt-c", title: "C", thumbnailUrl: "https://t/c" },
		]);
		const last = progress.at(-1);
		expect(last).toEqual({ videoIndex: 1, total: 3, percent: 100 });
	});
});
