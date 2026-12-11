// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Założenia kodowane przez te testy (#256):
 * - Szkielet trzyma się SEARCH_SKELETON_DELAY_MS (5000 ms) od pojawienia się
 *   zapytania i od każdej jego zmiany.
 * - Czyste /search (undefined) nie trzyma szkieletu.
 */
import { act, renderHook } from "@testing-library/react";
import { SEARCH_SKELETON_DELAY_MS, useSkeletonDelay } from "./use-skeleton-delay";

describe("useSkeletonDelay", () => {
	it("holds skeleton for the full delay and releases exactly after it", () => {
		vi.useFakeTimers();

		const { result } = renderHook(() => useSkeletonDelay("pierwsze"));
		expect(result.current).toBe(true);

		act(() => {
			vi.advanceTimersByTime(SEARCH_SKELETON_DELAY_MS - 1);
		});
		expect(result.current).toBe(true);

		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(result.current).toBe(false);

		vi.useRealTimers();
	});

	it("re-arms on every query change", () => {
		vi.useFakeTimers();

		const { result, rerender } = renderHook(({ q }) => useSkeletonDelay(q), {
			initialProps: { q: "a" },
		});
		expect(result.current).toBe(true);

		act(() => {
			vi.advanceTimersByTime(SEARCH_SKELETON_DELAY_MS);
		});
		expect(result.current).toBe(false);

		rerender({ q: "b" });
		expect(result.current).toBe(true);

		act(() => {
			vi.advanceTimersByTime(SEARCH_SKELETON_DELAY_MS);
		});
		expect(result.current).toBe(false);

		vi.useRealTimers();
	});

	it("does not hold on clean /search (undefined)", () => {
		vi.useFakeTimers();

		const { result } = renderHook(() => useSkeletonDelay(undefined));
		expect(result.current).toBe(false);

		act(() => {
			vi.advanceTimersByTime(10000);
		});
		expect(result.current).toBe(false);

		vi.useRealTimers();
	});

	it("delay constant is 5 seconds", () => {
		expect(SEARCH_SKELETON_DELAY_MS).toBe(5000);
	});
});
