// SPDX-License-Identifier: AGPL-3.0-or-later
// Zapis edycji = JEDEN PATCH z całą treścią (dawniej 3–4 PATCH-e, z których każdy
// pośredni zerowywał opis). Założenia zakodowane w testach:
// - nowe zdjęcia/pliki i usunięte zdjęcia idą przed PATCH-em, wideo po nich;
// - body zawiera tylko to, co ruszone: brak imageOrder/files/location, gdy
//   niezmienione; description/mentions/videos zawsze;
// - nowe zdjęcia w imageOrder są adresowane po cfImageId (id wierszy powstaje na serwerze);
// - klient nie woła yt-delete — wideo usunięte z listy kasuje serwer przy PATCH-u;
// - błąd uploadu wideo = zero PATCH-y; 404 przy DELETE zdjęcia nie blokuje zapisu.
import type { PostData } from "@/api/posts";
import {
	toExistingPostFile,
	toExistingVideo,
	toMediaItem,
	toNewPostFile,
	toPendingVideo,
} from "@/components/app/composer/composer-rules";
import {
	planPostPatch,
	type SavePostEditInput,
	savePostEdit,
} from "@/components/app/composer/use-save-post-edit";
import { runVideoUpload } from "@/components/video/use-video-upload";
import { compressImage } from "@/images/compress";
import { UploadFlowError } from "@/images/upload";
import { FakeXHR } from "@/test/fake-xhr";

vi.mock("@/images/compress", () => ({
	compressImage: vi.fn(),
}));

vi.mock("@/components/video/use-video-upload", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/components/video/use-video-upload")>()),
	runVideoUpload: vi.fn(),
}));

const mockRunVideoUpload = vi.mocked(runVideoUpload);

const NOW = "2026-01-01T12:00:00.000Z";
const VIDEO_1 = { youtubeVideoId: "yt-1", title: "Pierwszy", thumbnailUrl: "https://t/1" };
const VIDEO_2 = { youtubeVideoId: "yt-2", title: "Drugi", thumbnailUrl: "https://t/2" };
const FILE_1 = { id: "f1", key: "k1", name: "dokument.pdf", size: 10, mimeType: "application/pdf" };

const post: PostData = {
	id: "post-1",
	authorId: "u1",
	description: "hello",
	videos: [VIDEO_1, VIDEO_2],
	poll: null,
	location: { lat: 50.5, lng: 20.25, label: "Domek" },
	createdAt: NOW,
	updatedAt: NOW,
	author: { id: "u1", name: "Tomek" },
	commentCount: 0,
	images: [
		{ id: "img-1", postId: "post-1", cfImageId: "cf-1", displayOrder: 0, createdAt: NOW },
		{ id: "img-2", postId: "post-1", cfImageId: "cf-2", displayOrder: 1, createdAt: NOW },
	],
	files: [FILE_1],
};

function existingMedia(...ids: string[]) {
	return ids.map((id) => ({
		id,
		existingId: id,
		preview: `https://imagedelivery.net/hash/${id}/thumbnail`,
	}));
}

/** Stan formularza: 1:1 to, co jest w poście. */
function unchangedInput(): SavePostEditInput {
	return {
		description: "hello",
		mentions: [],
		media: existingMedia("img-1", "img-2"),
		videos: [VIDEO_1, VIDEO_2].map(toExistingVideo),
		files: [toExistingPostFile(FILE_1)],
		location: undefined,
	};
}

interface FetchCall {
	url: string;
	method: string;
	body: unknown;
}

interface StubOptions {
	patchStatus?: number;
	deleteStatus?: number;
}

/** Ciało żądania zapisane do inspekcji: JSON sparsowany, FormData jako mapa pól. */
function parseBody(init?: RequestInit): unknown {
	const raw = init?.body;
	if (typeof raw === "string") return JSON.parse(raw);
	if (raw instanceof FormData) return Object.fromEntries(raw.entries());
	return raw;
}

function ok(status: number, json: unknown) {
	return { ok: true, status, json: async () => json };
}

/** Odpowiedzi wg adresu: upload-urls, post-files, DELETE zdjęcia, PATCH. */
function respond(url: string, method: string, init: RequestInit | undefined, options: StubOptions) {
	if (url.endsWith("/api/app/images/upload-urls")) {
		const { count } = JSON.parse(String(init?.body)) as { count: number };
		return ok(200, {
			data: Array.from({ length: count }, (_, i) => ({
				cfImageId: `cf-new-${i + 1}`,
				uploadURL: `https://upload/cf-new-${i + 1}`,
			})),
		});
	}
	if (url.endsWith("/api/app/post-files")) {
		const file = (init?.body as FormData).get("file") as File;
		return ok(201, {
			data: { key: `k-${file.name}`, name: file.name, size: file.size, mimeType: file.type },
		});
	}
	if (url.includes("/api/app/posts/post-1/images/")) {
		const status = options.deleteStatus ?? 204;
		return { ok: status < 400, status, json: async () => ({ error: "Not found" }) };
	}
	if (url.endsWith("/api/app/posts/post-1") && method === "PATCH") {
		const status = options.patchStatus ?? 200;
		return status < 400
			? ok(status, { data: post })
			: {
					ok: false,
					status,
					json: async () => ({ error: status === 403 ? "Forbidden" : "Validation failed" }),
				};
	}
	throw new Error(`unexpected fetch: ${method} ${url}`);
}

/** fetch podsłuchiwany na granicy sieci. */
function stubFetch(options: StubOptions = {}) {
	const calls: FetchCall[] = [];
	const mock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
		const url = String(input);
		const method = init?.method ?? "GET";
		calls.push({ url, method, body: parseBody(init) });
		return respond(url, method, init, options);
	});
	vi.stubGlobal("fetch", mock);
	return {
		mock,
		calls,
		byMethod: (method: string) => calls.filter((call) => call.method === method),
		patchBody: () => fetchCallsToBody(calls),
	};
}

function fetchCallsToBody(calls: FetchCall[]): unknown {
	const patch = calls.find((call) => call.method === "PATCH");
	return patch?.body;
}

/** Domyka XHR-y uploadu zdjęć sukcesem, gdy już wystartują. */
async function finishImageUploads(count: number) {
	await vi.waitFor(() => expect(FakeXHR.instances).toHaveLength(count));
	for (const xhr of FakeXHR.instances) xhr.respond(200);
}

beforeEach(() => {
	vi.mocked(compressImage).mockImplementation(async (file) => file);
	vi.stubGlobal("XMLHttpRequest", FakeXHR);
	mockRunVideoUpload.mockImplementation(async (input) => ({
		youtubeVideoId: `yt-${input.title}`,
		thumbnailUrl: `https://t/${input.title}`,
	}));
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
	FakeXHR.instances = [];
});

describe("savePostEdit — jeden PATCH", () => {
	it("nic nie zmienione → dokładnie jedno żądanie: PATCH z opisem, wspomnieniami i wideo; bez zdjęć, plików i lokalizacji", async () => {
		const fetch = stubFetch();

		await savePostEdit(post, unchangedInput());

		expect(fetch.calls).toHaveLength(1);
		expect(fetch.patchBody()).toEqual({
			description: "hello",
			mentions: [],
			videos: [VIDEO_1, VIDEO_2],
		});
	});

	it("nowe zdjęcie między istniejącymi: upload najpierw, potem PATCH z cfImageIds i imageOrder (nowe po cfImageId, istniejące po id)", async () => {
		const fetch = stubFetch();
		const input = unchangedInput();
		input.media = [
			existingMedia("img-1")[0],
			toMediaItem(new File(["x"], "nowe.jpg", { type: "image/jpeg" })),
			existingMedia("img-2")[0],
		];

		const saving = savePostEdit(post, input);
		await finishImageUploads(1);
		await saving;

		expect(fetch.byMethod("POST").map((call) => call.url)).toEqual(["/api/app/images/upload-urls"]);
		expect(FakeXHR.instances.map((xhr) => xhr.url)).toEqual(["https://upload/cf-new-1"]);
		expect(fetch.byMethod("PATCH")).toHaveLength(1);
		expect(fetch.patchBody()).toEqual({
			description: "hello",
			mentions: [],
			videos: [VIDEO_1, VIDEO_2],
			cfImageIds: ["cf-new-1"],
			imageOrder: ["img-1", "cf-new-1", "img-2"],
		});
	});

	it("usunięte istniejące zdjęcie: DELETE idzie przed PATCH-em, a PATCH nie niesie imageOrder, gdy kolejność pozostałych bez zmian", async () => {
		const fetch = stubFetch();
		const input = unchangedInput();
		input.media = [existingMedia("img-2")[0]];

		await savePostEdit(post, input);

		expect(fetch.byMethod("DELETE").map((call) => call.url)).toEqual([
			"/api/app/posts/post-1/images/img-1",
		]);
		expect(fetch.byMethod("PATCH")).toHaveLength(1);
		expect(fetch.patchBody()).not.toHaveProperty("imageOrder");
	});

	it("przestawione istniejące zdjęcia → imageOrder z nową kolejnością, bez cfImageIds", async () => {
		const fetch = stubFetch();
		const input = unchangedInput();
		input.media = existingMedia("img-2", "img-1");

		await savePostEdit(post, input);

		expect(fetch.patchBody()).toMatchObject({ imageOrder: ["img-2", "img-1"] });
		expect(fetch.patchBody()).not.toHaveProperty("cfImageIds");
	});

	it("wideo usunięte z listy: PATCH niesie krótszą listę, a klient nie woła yt-delete (to robi serwer)", async () => {
		const fetch = stubFetch();
		const input = unchangedInput();
		input.videos = [toExistingVideo(VIDEO_1)];

		await savePostEdit(post, input);

		expect(fetch.patchBody()).toMatchObject({ videos: [VIDEO_1] });
		expect(fetch.calls.some((call) => call.url.includes("yt-delete"))).toBe(false);
	});

	it("nowe wideo: upload do YouTube idzie przed PATCH-em, a jego wpis trafia do videos na swojej pozycji", async () => {
		const fetch = stubFetch();
		let patchCallsWhenVideoUploaded = -1;
		mockRunVideoUpload.mockImplementation(async (input) => {
			patchCallsWhenVideoUploaded = fetch.byMethod("PATCH").length;
			return { youtubeVideoId: `yt-${input.title}`, thumbnailUrl: `https://t/${input.title}` };
		});
		const input = unchangedInput();
		input.videos = [
			toExistingVideo(VIDEO_1),
			toPendingVideo(new File(["v"], "klip.mp4", { type: "video/mp4" })),
		];

		await savePostEdit(post, input);

		expect(mockRunVideoUpload).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ title: "klip" }),
			expect.any(Function),
		);
		expect(patchCallsWhenVideoUploaded).toBe(0);
		expect(fetch.patchBody()).toMatchObject({
			videos: [
				VIDEO_1,
				{ youtubeVideoId: "yt-klip", title: "klip", thumbnailUrl: "https://t/klip" },
			],
		});
	});

	it("nowy plik: POST /post-files przed PATCH-em; files = zostawione + nowe, w kolejności listy", async () => {
		const fetch = stubFetch();
		const input = unchangedInput();
		input.files = [
			...input.files,
			toNewPostFile(new File(["%PDF"], "notatka.pdf", { type: "application/pdf" })),
		];

		await savePostEdit(post, input);

		expect(fetch.byMethod("POST").map((call) => call.url)).toEqual(["/api/app/post-files"]);
		expect(fetch.patchBody()).toMatchObject({
			files: [
				{ key: "k1", name: "dokument.pdf", size: 10, mimeType: "application/pdf" },
				{ key: "k-notatka.pdf", name: "notatka.pdf", size: 4, mimeType: "application/pdf" },
			],
		});
	});

	it("usunięcie ostatniego pliku z listy też trafia do body (files: [])", async () => {
		const fetch = stubFetch();
		const input = unchangedInput();
		input.files = [];

		await savePostEdit(post, input);

		expect(fetch.patchBody()).toMatchObject({ files: [] });
	});

	it("lokalizacja: undefined = pole nie leci, null = usuwa, obiekt = nowa", async () => {
		const fetch = stubFetch();
		const input = unchangedInput();

		await savePostEdit(post, input);
		expect(fetch.patchBody()).not.toHaveProperty("location");

		fetch.calls.length = 0;
		await savePostEdit(post, { ...input, location: null });
		expect(fetch.patchBody()).toMatchObject({ location: null });

		fetch.calls.length = 0;
		await savePostEdit(post, { ...input, location: { lat: 10, lng: 10, label: "Nowe" } });
		expect(fetch.patchBody()).toMatchObject({
			location: { lat: 10, lng: 10, label: "Nowe" },
		});
	});

	it("pusty opis leci jako null (czyszczenie), wspomnienia jak w formularzu", async () => {
		const fetch = stubFetch();
		const mention = { userId: "u2", name: "Ania" };

		await savePostEdit(post, { ...unchangedInput(), description: "", mentions: [mention] });

		expect(fetch.patchBody()).toMatchObject({ description: null, mentions: [mention] });
	});
});

describe("savePostEdit — błędy", () => {
	it("nieudany upload wideo → zero żądań do serwera (post nietknięty)", async () => {
		const fetch = stubFetch();
		mockRunVideoUpload.mockRejectedValue(new Error("Błąd uploadu (500)"));
		const input = unchangedInput();
		input.videos = [toPendingVideo(new File(["v"], "klip.mp4", { type: "video/mp4" }))];

		await expect(savePostEdit(post, input)).rejects.toThrow("Błąd uploadu (500)");
		expect(fetch.calls).toHaveLength(0);
	});

	it("PATCH 403 → komunikat o braku uprawnień (UploadFlowError ze statusem w szczegółach)", async () => {
		stubFetch({ patchStatus: 403 });

		const error = await savePostEdit(post, unchangedInput()).catch((e: unknown) => e);

		expect(error).toBeInstanceOf(UploadFlowError);
		expect(error).toMatchObject({
			kind: "http",
			message: "Brak uprawnień do edycji tego posta",
			detail: "HTTP 403",
		});
	});

	it("PATCH z innym błędem (400) → ogólny komunikat, status w szczegółach (jak dotychczas na ekranie edycji)", async () => {
		stubFetch({ patchStatus: 400 });

		const error = await savePostEdit(post, unchangedInput()).catch((e: unknown) => e);

		expect(error).toMatchObject({
			kind: "http",
			message: "Nie udało się edytować posta",
			detail: "HTTP 400",
		});
	});

	it("DELETE zdjęcia, które już zniknęło (404, np. ponowienie po nieudanym zapisie), nie blokuje zapisu", async () => {
		const fetch = stubFetch({ deleteStatus: 404 });
		const input = unchangedInput();
		input.media = [existingMedia("img-2")[0]];

		await savePostEdit(post, input);

		expect(fetch.byMethod("PATCH")).toHaveLength(1);
	});
});

describe("planPostPatch — czyste reguły body", () => {
	const uploaded = { cfImageIds: [], fileMetas: [], videos: [VIDEO_1, VIDEO_2] };

	it("pusta lista wideo → videos: [] (serwer usuwa klipy z YouTube)", () => {
		const body = planPostPatch(
			post,
			{ ...unchangedInput(), videos: [] },
			{ ...uploaded, videos: [] },
		);

		expect(body.videos).toEqual([]);
	});

	it("zmiana kolejności istniejących zdjęć → imageOrder; sam nowy plik → tylko files", () => {
		const reordered = unchangedInput();
		reordered.media = existingMedia("img-2", "img-1");
		expect(planPostPatch(post, reordered, uploaded).imageOrder).toEqual(["img-2", "img-1"]);

		const withFile = unchangedInput();
		withFile.files = [...withFile.files, toNewPostFile(new File(["x"], "a.pdf"))];
		const body = planPostPatch(
			post,
			withFile,
			uploaded.fileMetas.length
				? uploaded
				: { ...uploaded, fileMetas: [{ key: "k-a", name: "a.pdf", size: 1, mimeType: "" }] },
		);
		expect(body).not.toHaveProperty("imageOrder");
		expect(body.files).toHaveLength(2);
	});
});
