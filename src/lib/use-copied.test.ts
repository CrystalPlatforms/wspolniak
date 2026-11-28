// SPDX-License-Identifier: AGPL-3.0-or-later
import { act, renderHook } from "@testing-library/react";
import { useCopied } from "./use-copied";

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
	vi.useFakeTimers();
	writeText.mockReset().mockResolvedValue(undefined);
	Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});

afterEach(() => {
	vi.useRealTimers();
});

describe("useCopied", () => {
	it("starts as not copied", () => {
		const { result } = renderHook(() => useCopied());

		expect(result.current.copied).toBe(false);
	});

	it("copy writes to the clipboard and confirms for 2 s", async () => {
		const { result } = renderHook(() => useCopied());

		await act(async () => {
			await result.current.copy("https://wspolniak.com/app/u/abc");
		});
		expect(writeText).toHaveBeenCalledWith("https://wspolniak.com/app/u/abc");
		expect(result.current.copied).toBe(true);

		act(() => {
			vi.advanceTimersByTime(1999);
		});
		expect(result.current.copied).toBe(true);

		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(result.current.copied).toBe(false);
	});

	it("a second copy restarts the 2 s window", async () => {
		const { result } = renderHook(() => useCopied());

		await act(async () => {
			await result.current.copy("a");
		});
		act(() => {
			vi.advanceTimersByTime(1500);
		});
		await act(async () => {
			await result.current.copy("b");
		});
		act(() => {
			vi.advanceTimersByTime(1999);
		});
		expect(result.current.copied).toBe(true);

		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(result.current.copied).toBe(false);
	});

	it("stays false when the clipboard is unavailable", async () => {
		writeText.mockRejectedValue(new Error("NotAllowed"));
		const { result } = renderHook(() => useCopied());

		await act(async () => {
			await result.current.copy("a");
		});

		expect(result.current.copied).toBe(false);
	});

	it("reset clears the confirmation immediately", async () => {
		const { result } = renderHook(() => useCopied());

		await act(async () => {
			await result.current.copy("a");
		});
		expect(result.current.copied).toBe(true);

		act(() => {
			result.current.reset();
		});
		expect(result.current.copied).toBe(false);
	});
});
