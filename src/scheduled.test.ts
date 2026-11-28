// SPDX-License-Identifier: AGPL-3.0-or-later
import { runCalendarJob } from "@/calendar/job";
import { runScheduled } from "./scheduled";

vi.mock("@/calendar/job", () => ({
	runCalendarJob: vi.fn(),
}));

const mockCalendar = vi.mocked(runCalendarJob);

describe("runScheduled", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("runs the calendar job for now with the worker env and ctx", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-11-28T06:00:00Z"));
		const env = { APP_URL: "https://wspolniak.test" } as unknown as Env;
		const ctx = { waitUntil: vi.fn() } as unknown as ExecutionContext;

		await runScheduled(env, ctx);

		expect(mockCalendar).toHaveBeenCalledExactlyOnceWith(
			new Date("2026-11-28T06:00:00Z"),
			env,
			ctx,
		);
		vi.useRealTimers();
	});
});
