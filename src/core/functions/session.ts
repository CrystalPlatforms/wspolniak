// SPDX-License-Identifier: AGPL-3.0-or-later
import { createServerFn } from "@tanstack/react-start";

export const getSession = createServerFn({ method: "GET" }).handler(async () => {
	const [{ env }, { getSessionUser }] = await Promise.all([
		import("cloudflare:workers"),
		import("@/core/session"),
	]);
	return getSessionUser(env.SESSION_SECRET);
});
