// SPDX-License-Identifier: AGPL-3.0-or-later
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Jedna strona feedu po stronie serwera: loader trasy (SSR) i fetchNextPage na kliencie. */
export const getFeedPage = createServerFn({ method: "GET" })
	.validator(
		z.object({
			cursor: z.object({ createdAt: z.string(), id: z.string() }).optional(),
		}),
	)
	.handler(async ({ data }) => {
		const [{ env }, { assembleFeedPage }, { getSessionUser }] = await Promise.all([
			import("cloudflare:workers"),
			import("@/core/feed"),
			import("@/core/session"),
		]);
		const session = await getSessionUser(env.SESSION_SECRET);
		return assembleFeedPage({
			cursor: data.cursor,
			imageAccountHash: env.CLOUDFLARE_IMAGES_ACCOUNT_HASH,
			viewerId: session?.userId ?? null,
		});
	});
