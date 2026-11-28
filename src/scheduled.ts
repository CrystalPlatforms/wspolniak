// SPDX-License-Identifier: AGPL-3.0-or-later
import { runCalendarJob } from "@/calendar/job";

export async function runScheduled(env: Env, ctx: ExecutionContext): Promise<void> {
	await runCalendarJob(new Date(), env, ctx);
}
