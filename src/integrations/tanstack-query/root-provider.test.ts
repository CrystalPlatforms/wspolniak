// SPDX-License-Identifier: AGPL-3.0-or-later
import { getContext } from "./root-provider";

describe("QueryClient configuration", () => {
	it("wires shouldRetry as the default query retry (failureCount is 0-based)", () => {
		const { queryClient } = getContext();
		const retry = queryClient.getDefaultOptions().queries?.retry;
		expect(typeof retry).toBe("function");

		const serverError = new Error("Server error");
		(serverError as Error & { status?: number }).status = 500;

		const retryFn = retry as (failureCount: number, error: Error) => boolean;
		// Trzy próby łącznie: failureCount 0 i 1 jeszcze ponawiają, 2 (trzecia porażka) nie.
		expect(retryFn(0, serverError)).toBe(true);
		expect(retryFn(1, serverError)).toBe(true);
		expect(retryFn(2, serverError)).toBe(false);
	});
});
