// SPDX-License-Identifier: AGPL-3.0-or-later
import { AppError } from "@/core/errors";
import { searchAlbums } from "@/db/albums";
import { searchComments } from "@/db/comments";
import { searchPosts } from "@/db/posts";
import { createAuthedApi } from "@/hono/factory";

const SEARCH_LIMIT_PER_GROUP = 12;

const searchEndpoint = createAuthedApi();

searchEndpoint.get("/", async (c) => {
	const q = (c.req.query("q") ?? "").trim();
	if (!q || q.length > 200) {
		throw new AppError("Podaj frazę do wyszukania", 400);
	}

	const [posts, comments, albums] = await Promise.all([
		searchPosts(q, SEARCH_LIMIT_PER_GROUP),
		searchComments(q, SEARCH_LIMIT_PER_GROUP),
		searchAlbums(q, SEARCH_LIMIT_PER_GROUP),
	]);
	return c.json({
		data: { posts, comments, albums },
		meta: { imageAccountHash: c.env.CLOUDFLARE_IMAGES_ACCOUNT_HASH },
	});
});

export default searchEndpoint;
