// SPDX-License-Identifier: AGPL-3.0-or-later
import { downloadImage, isAndroidWrapper, saveBlob } from "@/lib/download-image";

function mockFetchSuccess(options: { withLength?: boolean } = {}) {
	const mockBlob = new Blob(["fake-image-data"], { type: "image/jpeg" });
	if (options.withLength) {
		const bytes = new TextEncoder().encode("fake-image-data");
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue({
				ok: true,
				headers: {
					get: (name: string) => (name === "content-length" ? String(bytes.length) : "image/jpeg"),
				},
				body: new ReadableStream({
					start(controller) {
						controller.enqueue(bytes);
						controller.close();
					},
				}),
			}),
		);
		return;
	}
	vi.stubGlobal(
		"fetch",
		vi.fn().mockResolvedValue({
			ok: true,
			blob: () => Promise.resolve(mockBlob),
			headers: { get: () => null },
			body: null,
		}),
	);
}

function mockFetchFailure() {
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
}

function stubAnchor() {
	const clickSpy = vi.fn();
	vi.stubGlobal("URL", {
		...URL,
		createObjectURL: vi.fn().mockReturnValue("blob:http://localhost/fake"),
		revokeObjectURL: vi.fn(),
	});
	vi.stubGlobal("document", {
		...document,
		createElement: vi.fn().mockReturnValue({ click: clickSpy, href: "", download: "", style: {} }),
		body: { appendChild: vi.fn(), removeChild: vi.fn() },
	});
	return { clickSpy, createObjectURL: vi.mocked(URL.createObjectURL) };
}

type BridgeShape = {
	getPendingFiles: () => string;
	clearPendingFiles: () => void;
	saveFile?: (name: string, mime: string, base64: string) => boolean;
};

function stubBridge(saveFile?: BridgeShape["saveFile"]) {
	(globalThis as Record<string, unknown>).WspolniakBridge = {
		getPendingFiles: () => "[]",
		clearPendingFiles: () => {},
		saveFile,
	};
}

/** Telefon z Web Share API: mobilny UA + navigator.share/canShare. */
function stubMobileShare() {
	Object.defineProperty(navigator, "userAgent", {
		value: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
		configurable: true,
	});
	const share = vi.fn(async (_data: ShareData) => {});
	Object.assign(navigator, { share, canShare: () => true });
	return share;
}

afterEach(() => {
	delete (globalThis as Record<string, unknown>).WspolniakBridge;
	delete (navigator as { share?: unknown }).share;
	delete (navigator as { canShare?: unknown }).canShare;
	delete (navigator as { userAgent?: unknown }).userAgent;
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("downloadImage", () => {
	it("fetches image and triggers download", async () => {
		mockFetchSuccess();
		const { clickSpy, createObjectURL } = stubAnchor();

		await downloadImage("https://example.com/image.jpg", "photo.jpg");

		expect(fetch).toHaveBeenCalledWith("https://example.com/image.jpg");
		expect(clickSpy).toHaveBeenCalledTimes(1);
		expect(createObjectURL).toHaveBeenCalledTimes(1);
	});

	it("raportuje postęp, gdy serwer podaje content-length", async () => {
		mockFetchSuccess({ withLength: true });
		stubAnchor();
		const onProgress = vi.fn();

		await downloadImage("https://example.com/image.jpg", "photo.jpg", onProgress);

		expect(onProgress).toHaveBeenLastCalledWith(15, 15);
	});

	it("opens image in new tab on download failure", async () => {
		mockFetchFailure();
		const openSpy = vi.fn();
		vi.stubGlobal("window", { ...window, open: openSpy });

		await downloadImage("https://example.com/image.jpg", "photo.jpg");

		expect(openSpy).toHaveBeenCalledWith("https://example.com/image.jpg", "_blank");
	});

	it("telefon z Web Share: proponuje arkusz udostępniania zamiast zapisu (bez content-length)", async () => {
		mockFetchSuccess();
		const share = stubMobileShare();
		const { createObjectURL } = stubAnchor();

		await downloadImage("https://example.com/image.jpg", "photo.jpg");

		expect(share).toHaveBeenCalledTimes(1);
		const [shared] = share.mock.calls[0]?.[0]?.files ?? [];
		expect(shared).toBeInstanceOf(File);
		expect(shared).toMatchObject({ name: "photo.jpg", type: "image/jpeg" });
		expect(createObjectURL).not.toHaveBeenCalled();
	});

	it("telefon z Web Share: proponuje arkusz udostępniania także przy strumieniu z content-length", async () => {
		mockFetchSuccess({ withLength: true });
		const share = stubMobileShare();
		const { createObjectURL } = stubAnchor();

		await downloadImage("https://example.com/image.jpg", "photo.jpg");

		expect(share).toHaveBeenCalledTimes(1);
		expect(createObjectURL).not.toHaveBeenCalled();
	});

	it("zamknięcie arkusza przez użytkownika spada do zwykłego zapisu", async () => {
		mockFetchSuccess();
		const share = stubMobileShare();
		share.mockRejectedValue(new DOMException("share aborted", "AbortError"));
		const { clickSpy } = stubAnchor();

		await downloadImage("https://example.com/image.jpg", "photo.jpg");

		expect(clickSpy).toHaveBeenCalledTimes(1);
	});

	it("desktop bez Web Share zapisuje plik", async () => {
		mockFetchSuccess();
		const { clickSpy } = stubAnchor();

		await downloadImage("https://example.com/image.jpg", "photo.jpg");

		expect(clickSpy).toHaveBeenCalledTimes(1);
	});
});

// Powłoka Androida (#225): blob+a[download] nie działa w WebView — bajty idą
// mostkiem do MediaStore (saveFile), bez nawigacji.
describe("zapis w powłoce Androida (#225)", () => {
	it("saveBlob przekazuje base64 do mostka, potwierdza zapis i nie tworzy kotwicy", async () => {
		const saveFile = vi.fn((_name: string, _mime: string, _base64: string) => true);
		stubBridge(saveFile);
		const alert = vi.fn();
		vi.stubGlobal("alert", alert);
		const { clickSpy, createObjectURL } = stubAnchor();

		await saveBlob(new Blob(["abc"], { type: "image/jpeg" }), "wakacje.jpg");

		expect(saveFile).toHaveBeenCalledWith(
			"wakacje.jpg",
			"image/jpeg",
			expect.not.stringContaining("data:"),
		);
		const base64 = saveFile.mock.calls[0]?.[2] ?? "";
		expect(atob(base64)).toBe("abc");
		expect(alert).toHaveBeenCalledWith(
			"Zapisano do galerii, jeśli nie ma — powinno być w Pobranych",
		);
		expect(createObjectURL).not.toHaveBeenCalled();
		expect(clickSpy).not.toHaveBeenCalled();
	});

	it("starsza powłoka bez saveFile: zapis kotwicą, bez potwierdzenia", async () => {
		stubBridge(undefined);
		const alert = vi.fn();
		vi.stubGlobal("alert", alert);
		const { clickSpy } = stubAnchor();

		await saveBlob(new Blob(["abc"]), "x.jpg");

		expect(clickSpy).toHaveBeenCalledTimes(1);
		expect(alert).not.toHaveBeenCalled();
	});

	it("downloadImage w powłoce idzie mostkiem zamiast kotwicy", async () => {
		mockFetchSuccess();
		const saveFile = vi.fn((_name: string, _mime: string, _base64: string) => true);
		stubBridge(saveFile);
		vi.stubGlobal("alert", vi.fn());
		const { createObjectURL } = stubAnchor();

		await downloadImage("https://example.com/image.jpg", "photo.jpg");

		expect(saveFile.mock.calls[0]?.[0]).toBe("photo.jpg");
		expect(createObjectURL).not.toHaveBeenCalled();
	});

	it("isAndroidWrapper rozpoznaje obecność i brak mostka", () => {
		expect(isAndroidWrapper()).toBe(false);

		stubBridge(undefined);
		expect(isAndroidWrapper()).toBe(true);
	});
});
