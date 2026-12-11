// SPDX-License-Identifier: AGPL-3.0-or-later

import { createSendWebPushFromEnv } from "@/core/web-push";
import { recordDelivery } from "@/db/push-delivery-events/queries";
import {
	deleteSubscriptionByEndpoint,
	getActiveSubscriptions,
	getSubscriptionsByUserId,
	type PushSubscription,
} from "@/db/push-subscriptions/queries";
import { notifyMentions, notifyNewComment, notifyNewPost, notifySessionsRevoked } from "./notify";

vi.mock("@/core/web-push", () => ({ createSendWebPushFromEnv: vi.fn() }));
vi.mock("@/db/push-subscriptions/queries", () => ({
	deleteSubscriptionByEndpoint: vi.fn(),
	getActiveSubscriptions: vi.fn(),
	getSubscriptionsByUserId: vi.fn(),
}));
vi.mock("@/db/push-delivery-events/queries", () => ({ recordDelivery: vi.fn() }));

const mockCreateSender = vi.mocked(createSendWebPushFromEnv);
const mockGetActive = vi.mocked(getActiveSubscriptions);
const mockGetByUser = vi.mocked(getSubscriptionsByUserId);
const mockDeleteSubscription = vi.mocked(deleteSubscriptionByEndpoint);
const mockRecordDelivery = vi.mocked(recordDelivery);

const ENV = { VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv" } as unknown as Env;
const NO_VAPID_ENV = {} as unknown as Env;

const sendPush = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));

function sub(userId: string, sessionId: string | null = null): PushSubscription {
	return {
		id: `sub-${userId}`,
		userId,
		endpoint: `https://push.example.com/${userId}`,
		p256dh: "k1",
		auth: "a1",
		sessionId,
		createdAt: new Date("2026-01-01T00:00:00Z"),
	};
}

const NEW_POST = { postId: "post-1", authorId: "author-1", authorName: "Mama" };

function silenceConsole() {
	return vi.spyOn(console, "error").mockImplementation(() => {});
}

beforeEach(() => {
	vi.clearAllMocks();
	sendPush.mockResolvedValue(new Response(null, { status: 201 }));
	mockCreateSender.mockReturnValue(sendPush);
	mockGetActive.mockResolvedValue([]);
	mockGetByUser.mockResolvedValue([]);
	mockDeleteSubscription.mockResolvedValue(true);
	mockRecordDelivery.mockResolvedValue(undefined);
});

describe("notifyNewPost", () => {
	it("sends the new-post payload to every active subscription except the author", async () => {
		mockGetActive.mockResolvedValue([sub("u-ania"), sub("u-andrzej")]);

		await notifyNewPost(ENV, NEW_POST);

		expect(mockGetActive).toHaveBeenCalledExactlyOnceWith("author-1");
		expect(sendPush).toHaveBeenCalledTimes(2);
		expect(sendPush).toHaveBeenLastCalledWith(sub("u-andrzej"), {
			title: "Mama dodał(a) zdjęcie",
			body: "",
			icon: "/logo192.png",
			url: "/app/post/post-1",
		});
	});

	it("records each delivery under the 'post' trigger", async () => {
		mockGetActive.mockResolvedValue([sub("u-ania")]);

		await notifyNewPost(ENV, NEW_POST);

		expect(mockRecordDelivery).toHaveBeenCalledExactlyOnceWith({
			endpoint: "https://push.example.com/u-ania",
			userId: "u-ania",
			outcome: "success",
			statusCode: 201,
			triggerKind: "post",
		});
	});

	it("does nothing when nobody else is subscribed", async () => {
		await notifyNewPost(ENV, NEW_POST);

		expect(sendPush).not.toHaveBeenCalled();
		expect(mockRecordDelivery).not.toHaveBeenCalled();
	});

	it("sends nothing and makes no database calls when VAPID is not configured", async () => {
		mockCreateSender.mockReturnValue(null);

		await notifyNewPost(NO_VAPID_ENV, NEW_POST);

		expect(mockGetActive).not.toHaveBeenCalled();
		expect(sendPush).not.toHaveBeenCalled();
		expect(mockRecordDelivery).not.toHaveBeenCalled();
	});
});

describe("notifyNewComment", () => {
	const NEW_COMMENT = {
		postId: "post-1",
		postAuthorId: "post-author-1",
		authorId: "commenter-1",
		authorName: "Tata",
		snippet: "Fajne!",
	};

	it("sends the comment payload to the post author's subscriptions under the 'comment' trigger", async () => {
		mockGetByUser.mockResolvedValue([sub("post-author-1")]);

		await notifyNewComment(ENV, NEW_COMMENT);

		expect(mockGetByUser).toHaveBeenCalledExactlyOnceWith("post-author-1");
		expect(sendPush).toHaveBeenCalledExactlyOnceWith(sub("post-author-1"), {
			title: "Tata skomentował(a) Twoje zdjęcie",
			body: "Fajne!",
			icon: "/logo192.png",
			url: "/app/post/post-1",
		});
		expect(mockRecordDelivery).toHaveBeenCalledWith(
			expect.objectContaining({
				userId: "post-author-1",
				outcome: "success",
				triggerKind: "comment",
			}),
		);
	});

	it("skips notification when commenter is the post author", async () => {
		await notifyNewComment(ENV, { ...NEW_COMMENT, authorId: "post-author-1" });

		expect(mockGetByUser).not.toHaveBeenCalled();
		expect(sendPush).not.toHaveBeenCalled();
	});

	it("sends nothing when VAPID is not configured", async () => {
		mockCreateSender.mockReturnValue(null);

		await notifyNewComment(ENV, NEW_COMMENT);

		expect(mockGetByUser).not.toHaveBeenCalled();
		expect(sendPush).not.toHaveBeenCalled();
	});
});

describe("notifyMentions", () => {
	const MENTIONS = {
		postId: "post-9",
		actorId: "u-kasia",
		actorName: "Kasia",
		userIds: ["u-ania", "u-andrzej"],
	};

	beforeEach(() => {
		mockGetByUser.mockImplementation((userId: string) => Promise.resolve([sub(userId)]));
	});

	it("sends a mention push to each mentioned user with subscriptions", async () => {
		await notifyMentions(ENV, MENTIONS);

		expect(mockGetByUser).toHaveBeenCalledWith("u-ania");
		expect(mockGetByUser).toHaveBeenCalledWith("u-andrzej");
		expect(sendPush).toHaveBeenCalledTimes(2);
		expect(sendPush).toHaveBeenCalledWith(sub("u-ania"), {
			title: "Kasia wspomniał(a) o Tobie w komentarzu",
			body: "",
			icon: "/logo192.png",
			url: "/app/post/post-9",
		});
	});

	it("records the deliveries under the 'mention' trigger", async () => {
		await notifyMentions(ENV, { ...MENTIONS, userIds: ["u-ania"] });

		expect(mockRecordDelivery).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ userId: "u-ania", triggerKind: "mention" }),
		);
	});

	it("skips self-mention — does not look up the actor's subscriptions", async () => {
		await notifyMentions(ENV, { ...MENTIONS, userIds: ["u-kasia", "u-ania"] });

		expect(mockGetByUser).not.toHaveBeenCalledWith("u-kasia");
		expect(sendPush).toHaveBeenCalledExactlyOnceWith(sub("u-ania"), expect.anything());
	});

	it("deduplicates mentions of the same user — one lookup, one push", async () => {
		await notifyMentions(ENV, { ...MENTIONS, userIds: ["u-ania", "u-ania"] });

		expect(mockGetByUser).toHaveBeenCalledTimes(1);
		expect(sendPush).toHaveBeenCalledTimes(1);
	});

	it("does nothing when no users are mentioned", async () => {
		await notifyMentions(ENV, { ...MENTIONS, userIds: [] });

		expect(mockGetByUser).not.toHaveBeenCalled();
		expect(sendPush).not.toHaveBeenCalled();
		expect(mockRecordDelivery).not.toHaveBeenCalled();
	});

	it("does not send when mentioned users have no subscriptions", async () => {
		mockGetByUser.mockResolvedValue([]);

		await notifyMentions(ENV, MENTIONS);

		expect(sendPush).not.toHaveBeenCalled();
		expect(mockRecordDelivery).not.toHaveBeenCalled();
	});

	it("sends nothing when VAPID is not configured", async () => {
		mockCreateSender.mockReturnValue(null);

		await notifyMentions(ENV, MENTIONS);

		expect(mockGetByUser).not.toHaveBeenCalled();
		expect(sendPush).not.toHaveBeenCalled();
	});
});

describe("delivery outcomes", () => {
	it("deletes the subscription and records 'gone' on 410", async () => {
		sendPush.mockResolvedValue(new Response(null, { status: 410 }));
		mockGetActive.mockResolvedValue([sub("u-ania")]);

		await notifyNewPost(ENV, NEW_POST);

		expect(mockDeleteSubscription).toHaveBeenCalledExactlyOnceWith(
			"https://push.example.com/u-ania",
		);
		expect(mockRecordDelivery).toHaveBeenCalledExactlyOnceWith({
			endpoint: "https://push.example.com/u-ania",
			userId: "u-ania",
			outcome: "gone",
			statusCode: 410,
			triggerKind: "post",
		});
	});

	it("records 'failure' with the status on a non-OK response and keeps the subscription", async () => {
		const consoleError = silenceConsole();
		sendPush.mockResolvedValue(new Response("boom", { status: 500 }));
		mockGetActive.mockResolvedValue([sub("u-ania")]);

		await notifyNewPost(ENV, NEW_POST);

		expect(mockDeleteSubscription).not.toHaveBeenCalled();
		expect(mockRecordDelivery).toHaveBeenCalledExactlyOnceWith({
			endpoint: "https://push.example.com/u-ania",
			userId: "u-ania",
			outcome: "failure",
			statusCode: 500,
			triggerKind: "post",
		});
		expect(consoleError).toHaveBeenCalled();
		consoleError.mockRestore();
	});

	it("records 'failure' without a status when the push service is unreachable", async () => {
		const consoleError = silenceConsole();
		sendPush.mockRejectedValue(new Error("network down"));
		mockGetActive.mockResolvedValue([sub("u-ania")]);

		await notifyNewPost(ENV, NEW_POST);

		expect(mockRecordDelivery).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ outcome: "failure", statusCode: null }),
		);
		consoleError.mockRestore();
	});

	it("a failing delivery log does not stop the fan-out", async () => {
		const consoleError = silenceConsole();
		mockRecordDelivery.mockRejectedValue(new Error("db down"));
		mockGetActive.mockResolvedValue([sub("u-ania"), sub("u-andrzej")]);

		await notifyNewPost(ENV, NEW_POST);

		expect(sendPush).toHaveBeenCalledTimes(2);
		expect(mockRecordDelivery).toHaveBeenCalledTimes(2);
		consoleError.mockRestore();
	});
});

describe("notifySessionsRevoked", () => {
	const TARGETED = {
		title: "Twoje urządzenie zostało wylogowane",
		body: "",
		icon: "/logo192.png",
		url: "/app",
	};
	const BROADCAST = {
		title: "Jedno z Twoich urządzeń zostało wylogowane",
		body: "",
		icon: "/logo192.png",
		url: "/app",
	};

	it("sends the targeted logout payload only to the subscription bound to the revoked session and removes it", async () => {
		mockGetByUser.mockResolvedValue([sub("u1", "sess-1")]);

		await notifySessionsRevoked(ENV, { userId: "u1", sessionIds: ["sess-1"] });

		expect(sendPush).toHaveBeenCalledExactlyOnceWith(sub("u1", "sess-1"), TARGETED);
		expect(mockDeleteSubscription).toHaveBeenCalledExactlyOnceWith("https://push.example.com/u1");
	});

	it("broadcasts to all of the user's subscriptions and deletes none when no revoked session had a binding", async () => {
		mockGetByUser.mockResolvedValue([sub("u1"), sub("u1-legacy")]);

		await notifySessionsRevoked(ENV, { userId: "u1", sessionIds: ["sess-9"] });

		expect(sendPush).toHaveBeenCalledTimes(2);
		expect(sendPush).toHaveBeenNthCalledWith(1, sub("u1"), BROADCAST);
		expect(sendPush).toHaveBeenNthCalledWith(2, sub("u1-legacy"), BROADCAST);
		expect(mockDeleteSubscription).not.toHaveBeenCalled();
	});

	it("informs subscriptions bound to other (live) sessions via the broadcast when the revoked session had no binding", async () => {
		mockGetByUser.mockResolvedValue([sub("u1-live", "sess-live")]);

		await notifySessionsRevoked(ENV, { userId: "u1", sessionIds: ["sess-9"] });

		expect(sendPush).toHaveBeenCalledExactlyOnceWith(sub("u1-live", "sess-live"), BROADCAST);
		expect(mockDeleteSubscription).not.toHaveBeenCalled();
	});

	it("handles a revoke-all: bound sessions get targeted payloads and removal, unbound ones trigger one broadcast", async () => {
		const boundRevoked = sub("u1", "sess-1");
		const boundAlive = sub("u1-other", "sess-3");
		mockGetByUser.mockResolvedValue([boundRevoked, boundAlive, sub("u1-legacy")]);

		await notifySessionsRevoked(ENV, { userId: "u1", sessionIds: ["sess-1", "sess-2"] });

		expect(sendPush).toHaveBeenCalledTimes(3);
		expect(sendPush).toHaveBeenNthCalledWith(1, boundRevoked, TARGETED);
		expect(sendPush).toHaveBeenNthCalledWith(2, boundAlive, BROADCAST);
		expect(sendPush).toHaveBeenNthCalledWith(3, sub("u1-legacy"), BROADCAST);
		expect(mockDeleteSubscription).toHaveBeenCalledExactlyOnceWith("https://push.example.com/u1");
	});

	it("does nothing when the user has no subscriptions", async () => {
		mockGetByUser.mockResolvedValue([]);

		await notifySessionsRevoked(ENV, { userId: "u1", sessionIds: ["sess-1"] });

		expect(sendPush).not.toHaveBeenCalled();
		expect(mockDeleteSubscription).not.toHaveBeenCalled();
	});

	it("does nothing when VAPID is not configured", async () => {
		mockCreateSender.mockReturnValue(null);

		await notifySessionsRevoked(NO_VAPID_ENV, { userId: "u1", sessionIds: ["sess-1"] });

		expect(mockGetByUser).not.toHaveBeenCalled();
		expect(sendPush).not.toHaveBeenCalled();
		expect(mockDeleteSubscription).not.toHaveBeenCalled();
	});
});
