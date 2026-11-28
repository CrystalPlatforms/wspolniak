// SPDX-License-Identifier: AGPL-3.0-or-later
import type { ExecutionContext } from "hono";
import { canDeletePost, canEditPost } from "@/core/authorization";
import { AppError } from "@/core/errors";
import { enrichPosts } from "@/core/feed";
import { notifyMentions, notifyNewPost } from "@/core/notify";
import { purgePostFiles, syncPostFiles, verifyPostFileKeys } from "@/core/post-files";
import { deleteYoutubeVideoInBackground } from "@/core/youtube";
import { deleteAlbumItemsByRefs } from "@/db/albums";
import { deleteBookmarksByPost } from "@/db/bookmarks";
import { createMentions, deleteMentionsByPost } from "@/db/mentions";
import { listPinnedPostIds, unpinPost } from "@/db/pinned-posts";
import { attachPostFiles, getPostFile } from "@/db/post-files";
import {
	addPostImages,
	countUserPostsToday,
	createPost,
	createPostSchema,
	deletePostImage,
	getPostById,
	type PostVideoEntry,
	type PostWithAuthorAndImages,
	reorderPostImages,
	softDeletePost,
	updatePost,
	updatePostSchema,
	voteOnPostPoll,
	votePostPollSchema,
} from "@/db/posts";
import { createAuthedApi, createHono } from "@/hono/factory";
import { forbidden, orNotFound, parseJson } from "@/hono/http";

const DAILY_POST_LIMIT = 50;

const postsEndpoint = createAuthedApi();

postsEndpoint.post("/", async (c) => {
	const user = c.get("user");
	const data = await parseJson(c, createPostSchema);

	const todayCount = await countUserPostsToday(user.userId);
	if (todayCount >= DAILY_POST_LIMIT) {
		return c.json({ error: `Osiągnięto dzienny limit postów (${DAILY_POST_LIMIT})` }, 429);
	}

	// Pliki (#243): klucze muszą istnieć w R2 (head) zanim post powstanie.
	const attachedFiles = data.files ?? [];
	if (attachedFiles.length > 0) {
		await verifyPostFileKeys(
			c.env.POST_FILES,
			attachedFiles.map((f) => f.key),
		);
	}

	const post = await createPost({
		authorId: user.userId,
		description: data.description,
		cfImageIds: data.cfImageIds ?? [],
		videos: data.videos ?? [],
		poll: data.poll ?? null,
		location: data.location ?? null,
	});

	if (attachedFiles.length > 0) {
		await attachPostFiles(post.post.id, attachedFiles);
	}

	const mentionUserIds = data.mentions.map((m) => m.userId);
	if (mentionUserIds.length > 0) {
		await createMentions({ postId: post.post.id, commentId: null, userIds: mentionUserIds });
		c.executionCtx.waitUntil(
			notifyMentions(c.env, {
				postId: post.post.id,
				actorId: user.userId,
				actorName: user.name,
				userIds: mentionUserIds,
			}),
		);
	}

	c.executionCtx.waitUntil(
		notifyNewPost(c.env, { postId: post.post.id, authorId: user.userId, authorName: user.name }),
	);

	return c.json({ data: post.post }, 201);
});

postsEndpoint.get("/:id", async (c) => {
	// #227: feed dokleja flagę `pinned` w assembleFeedPage — widok posta pobiera
	// pojedynczy rekord, więc tu musi sam oznaczyć przypięcie, inaczej menu
	// admina pokazuje „Przypnij post" także dla już przypiętych.
	const user = c.get("user");
	const [post, pinnedIds] = await Promise.all([
		orNotFound(getPostById(c.req.param("id"))),
		listPinnedPostIds(),
	]);
	// #241: ankieta wychodzi z zagregowanymi wynikami + głosem widza (liczba
	// liczy się serwerowo; tożsamości innych głosujących nigdy nie opuszczają API).
	const [enriched] = await enrichPosts([post], user.userId);
	return c.json({
		data: { ...enriched, pinned: pinnedIds.includes(enriched.id) },
		meta: { imageAccountHash: c.env.CLOUDFLARE_IMAGES_ACCOUNT_HASH },
	});
});

// GET /:id/files/:fileId (#243) — pobieranie załącznika: bucket prywatny, więc
// pliki wychodzą WYŁĄCZNIE tą autoryzowaną trasą (uwierzytelnieni członkowie
// dostają strumień z zachowanym typem MIME; anonimowi 401 z authMiddleware).
postsEndpoint.get("/:id/files/:fileId", async (c) => {
	const post = await orNotFound(getPostById(c.req.param("id")));
	const file = await orNotFound(getPostFile(post.id, c.req.param("fileId")));
	const object = await orNotFound(c.env.POST_FILES.get(file.key), "Plik nie istnieje w magazynie");

	return c.body(object.body, 200, {
		"content-type": object.httpMetadata?.contentType ?? file.mimeType,
		"content-length": String(object.size),
		"cache-control": "private, max-age=3600",
	});
});

// POST /:id/poll/vote (#241) — oddaj albo zmień głos (atomic upsert w domenie:
// jeden wiersz na głosującego). Zakres opcji waliduje domena wobec payloadu
// posta. Odpowiedź: same liczniki + głos wywołującego — tajność głosowania.
postsEndpoint.post("/:id/poll/vote", async (c) => {
	const user = c.get("user");
	const data = await parseJson(c, votePostPollSchema);

	const result = await voteOnPostPoll(c.req.param("id"), user.userId, data.optionIndex);
	return c.json({ data: result });
});

/** `imageOrder` odwołuje się do istniejących wierszy po id i do zdjęć z tego żądania po cfImageId. */
function assertImageOrderKnown(
	post: PostWithAuthorAndImages,
	appended: string[],
	imageOrder: string[] | null | undefined,
): void {
	const knownRefs = new Set([...post.images.map((img) => img.id), ...appended]);
	if (imageOrder?.some((ref) => !knownRefs.has(ref))) {
		throw new AppError("imageOrder contains unknown image ids", 400);
	}
}

/** Dopisuje nowe zdjęcia, potem przestawia kolejność — nowe są adresowane po `cfImageId`. */
async function appendAndReorderImages(
	post: PostWithAuthorAndImages,
	appended: string[],
	imageOrder: string[] | null | undefined,
): Promise<void> {
	const addedImages =
		appended.length > 0 ? await addPostImages(post.id, appended, post.images.length) : [];
	if (!imageOrder) return;
	const rowIdByRef = new Map(post.images.map((img) => [img.id, img.id] as const));
	for (const image of addedImages) rowIdByRef.set(image.cfImageId, image.id);
	await reorderPostImages(
		post.id,
		imageOrder.map((ref) => rowIdByRef.get(ref) ?? ref),
	);
}

/** Wideo, które zniknęły z listy, usuwa serwer w tle — jak przy usuwaniu posta (F3 #197). */
function scheduleDroppedVideoDeletes(
	ctx: ExecutionContext,
	env: Env,
	previous: PostVideoEntry[],
	next: PostVideoEntry[] | null | undefined,
): void {
	if (next === undefined) return;
	const kept = new Set((next ?? []).map((video) => video.youtubeVideoId));
	for (const video of previous) {
		if (!kept.has(video.youtubeVideoId)) {
			deleteYoutubeVideoInBackground(ctx, env, video.youtubeVideoId);
		}
	}
}

postsEndpoint.patch("/:id", async (c) => {
	const user = c.get("user");
	const data = await parseJson(c, updatePostSchema);

	const post = await orNotFound(getPostById(c.req.param("id")));

	if (!canEditPost(user, post)) {
		throw forbidden();
	}

	// Kolejność sprawdzana przed jakąkolwiek zmianą, by błędne `imageOrder` nie
	// zostawiło pół zapisanego posta.
	const appended = data.cfImageIds ?? [];
	assertImageOrderKnown(post, appended, data.imageOrder);

	// Pliki (#243): sync wg pełnej listy — zostawione zostają, nowe dochodzą
	// (weryfikacja head w R2), odebrane znikają z bazy i z storage od razu.
	if (data.files !== undefined) {
		await syncPostFiles(c.env.POST_FILES, post.id, data.files ?? []);
	}
	await appendAndReorderImages(post, appended, data.imageOrder);

	const updated = await updatePost(post.id, {
		description: data.description,
		videos: data.videos === null ? [] : data.videos,
		location: data.location,
	});

	if (data.mentions !== undefined) {
		await deleteMentionsByPost(post.id);
	}

	const mentionUserIds = data.mentions?.map((m) => m.userId) ?? [];
	if (mentionUserIds.length > 0) {
		await createMentions({ postId: post.id, commentId: null, userIds: mentionUserIds });
		c.executionCtx.waitUntil(
			notifyMentions(c.env, {
				postId: post.id,
				actorId: user.userId,
				actorName: user.name,
				userIds: mentionUserIds,
			}),
		);
	}

	scheduleDroppedVideoDeletes(c.executionCtx, c.env, post.videos, data.videos);

	return c.json({ data: updated });
});

postsEndpoint.delete("/:id", async (c) => {
	const user = c.get("user");

	const post = await orNotFound(getPostById(c.req.param("id")));

	if (!canDeletePost(user, post)) {
		throw forbidden();
	}

	// Soft-delete posta + kaskada: zakładki u wszystkich userów (#131), elementy
	// pożyczone do albumów (#174), przypięcie i wspomnienia. Niezależne operacje
	// na różnych tabelach → Promise.all (brak sekwencyjnych round-tripów).
	await Promise.all([
		softDeletePost(post.id),
		deleteBookmarksByPost(post.id),
		deleteAlbumItemsByRefs({
			kind: "post_photo",
			refs: post.images.map((image) => image.cfImageId),
		}),
		unpinPost(post.id),
		deleteMentionsByPost(post.id),
	]);

	// Pliki (#243): usunięcie posta czyści wiersze i obiekty R2 natychmiast
	// (soft-delete bez ścieżki restore — decyzja PRD #240).
	await purgePostFiles(c.env.POST_FILES, post.id);

	// Kaskada YouTube (Video v2 F3 #197, us story 15): po jednym fire-and-forget
	// delete na wideo posta — błąd YouTube nigdy nie wywraca żądania (#197).
	for (const video of post.videos) {
		deleteYoutubeVideoInBackground(c.executionCtx, c.env, video.youtubeVideoId);
	}

	return c.json({ data: { id: post.id } });
});

postsEndpoint.delete("/:id/images/:imageId", async (c) => {
	const user = c.get("user");

	const post = await orNotFound(getPostById(c.req.param("id")));

	if (!canEditPost(user, post)) {
		throw forbidden();
	}

	const deleted = await orNotFound(deletePostImage(post.id, c.req.param("imageId")));

	return c.json({ data: { id: deleted.id } });
});

// Public endpoint for shared posts (no auth required)
const publicPostsEndpoint = createHono();

publicPostsEndpoint.get("/:id", async (c) => {
	const post = await orNotFound(getPostById(c.req.param("id")));
	// Publiczny link udostępnienia pokazuje tekst + zdjęcia jak dotychczas —
	// ankieta/lokalizacja/pliki nie wychodzą bez sesji (prywatność rodziny).
	return c.json({
		data: { ...post, poll: undefined, location: undefined, files: undefined },
		meta: { imageAccountHash: c.env.CLOUDFLARE_IMAGES_ACCOUNT_HASH },
	});
});

export { publicPostsEndpoint };
export default postsEndpoint;
