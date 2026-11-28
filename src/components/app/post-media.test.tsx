// SPDX-License-Identifier: AGPL-3.0-or-later
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { makePost, makePostImage } from "@/test/post-fixture";
import { imageDownloadFilename, usePostLightbox, usePostVideoDialog } from "./post-media";

const post = makePost({
	images: [
		makePostImage({ id: "img-1", cfImageId: "cf-aaa" }),
		makePostImage({ id: "img-2", cfImageId: "cf-bbb", displayOrder: 1 }),
	],
});

const VIDEO = { youtubeVideoId: "abc", title: "Fiesta", thumbnailUrl: "https://img.example/t.jpg" };

interface ProbeProps {
	addToAlbum?: boolean;
	onOpenChange?: (open: boolean) => void;
}

function Probe({ addToAlbum, onOpenChange }: ProbeProps) {
	const { openImage, lightbox } = usePostLightbox(post, "hash-1", { addToAlbum, onOpenChange });
	const { video, openVideo, close } = usePostVideoDialog();
	return (
		<>
			<button type="button" onClick={() => openImage(1)}>
				otwórz drugie
			</button>
			<button type="button" onClick={() => openImage(null)}>
				zamknij
			</button>
			<button type="button" onClick={() => openVideo(VIDEO)}>
				otwórz wideo
			</button>
			<button type="button" onClick={close}>
				zamknij wideo
			</button>
			<output data-testid="lightbox">
				{JSON.stringify({
					open: lightbox.open,
					index: lightbox.initialIndex,
					srcs: lightbox.images.map((image) => image.src),
					alts: lightbox.images.map((image) => image.alt),
					refs: lightbox.images.map((image) => image.cfImageId ?? null),
				})}
			</output>
			<output data-testid="video">{video?.title ?? "closed"}</output>
		</>
	);
}

function lightboxState() {
	return JSON.parse(screen.getByTestId("lightbox").textContent ?? "{}") as {
		open: boolean;
		index: number;
		srcs: string[];
		alts: string[];
		refs: (string | null)[];
	};
}

afterEach(() => cleanup());

describe("usePostLightbox", () => {
	it("buduje listę kadrów z publicznych wariantów CDN i podpisów „Zdjęcie n”", () => {
		render(<Probe />);
		const state = lightboxState();

		expect(state.srcs).toEqual([
			"https://imagedelivery.net/hash-1/cf-aaa/public",
			"https://imagedelivery.net/hash-1/cf-bbb/public",
		]);
		expect(state.alts).toEqual(["Zdjęcie 1", "Zdjęcie 2"]);
	});

	it("bez addToAlbum kadry nie mają cfImageId (feed), z nim mają (widok posta)", () => {
		const first = render(<Probe />);
		expect(lightboxState().refs).toEqual([null, null]);
		first.unmount();

		render(<Probe addToAlbum />);
		expect(lightboxState().refs).toEqual(["cf-aaa", "cf-bbb"]);
	});

	it("openImage otwiera wskazany kadr i zgłasza otwarcie; null zamyka", () => {
		const onOpenChange = vi.fn();
		render(<Probe onOpenChange={onOpenChange} />);

		fireEvent.click(screen.getByRole("button", { name: "otwórz drugie" }));
		expect(lightboxState()).toMatchObject({ open: true, index: 1 });
		expect(onOpenChange).toHaveBeenLastCalledWith(true);

		fireEvent.click(screen.getByRole("button", { name: "zamknij" }));
		expect(lightboxState()).toMatchObject({ open: false, index: 0 });
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
	});

	it("mount zgłasza stan zamknięty", () => {
		const onOpenChange = vi.fn();
		render(<Probe onOpenChange={onOpenChange} />);

		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});

describe("usePostVideoDialog", () => {
	it("openVideo ustawia otwarty film, close go zamyka", () => {
		render(<Probe />);

		fireEvent.click(screen.getByRole("button", { name: "otwórz wideo" }));
		expect(screen.getByTestId("video").textContent).toBe("Fiesta");

		act(() => {
			fireEvent.click(screen.getByRole("button", { name: "zamknij wideo" }));
		});
		expect(screen.getByTestId("video").textContent).toBe("closed");
	});
});

describe("imageDownloadFilename", () => {
	it("buduje jedną nazwę dla lightboxa i widoku posta", () => {
		expect(imageDownloadFilename("img-1")).toBe("wspolniak-img-1.jpg");
	});
});
