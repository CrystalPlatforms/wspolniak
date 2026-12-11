// SPDX-License-Identifier: AGPL-3.0-or-later
import { buildPushPayload, fanOutPush, type PushPayload, type SubscriptionInfo } from "@/core/push";
import { createSendWebPushFromEnv } from "@/core/web-push";
import { type DeliveryTriggerKind, recordDelivery } from "@/db/push-delivery-events";
import {
	deleteSubscriptionByEndpoint,
	getActiveSubscriptions,
	getSubscriptionsByUserId,
} from "@/db/push-subscriptions";

interface NewPostPush {
	postId: string;
	authorId: string;
	authorName: string;
}

interface NewCommentPush {
	postId: string;
	postAuthorId: string;
	authorId: string;
	authorName: string;
	snippet: string;
}

interface MentionsPush {
	postId: string;
	actorId: string;
	actorName: string;
	userIds: string[];
}

type SendPush = (subscriptions: SubscriptionInfo[], payload: PushPayload) => Promise<void>;

/**
 * Fan-out push dla jednego wyzwalacza — null, gdy VAPID nie jest skonfigurowany
 * (push wyłączony dla instancji). Każda próba dostarczenia trafia do delivery logu.
 */
function createPushSender(env: Env, triggerKind: DeliveryTriggerKind): SendPush | null {
	const sendWebPush = createSendWebPushFromEnv(env);
	if (!sendWebPush) return null;

	const sendPush: typeof sendWebPush = async (subscription, payload) => {
		try {
			const res = await sendWebPush(subscription, payload);
			if (!res.ok && res.status !== 410) {
				const body = await res
					.clone()
					.text()
					.catch(() => "<no body>");
				// biome-ignore lint/suspicious/noConsole: surface push delivery failures in `wrangler tail`
				console.error("[push] non-OK response", {
					status: res.status,
					endpoint: subscription.endpoint,
					body,
				});
			}
			return res;
		} catch (error) {
			// biome-ignore lint/suspicious/noConsole: surface push delivery failures in `wrangler tail`
			console.error("[push] threw", { endpoint: subscription.endpoint, error: String(error) });
			throw error;
		}
	};

	return async (subscriptions, payload) => {
		await fanOutPush({
			subscriptions,
			payload,
			sendPush,
			deleteSubscription: deleteSubscriptionByEndpoint,
			onOutcome: async (outcome, endpoint, userId, statusCode) => {
				// Błąd zapisu delivery eventu nie może wywrócić fan-outu — bez tego
				// awaria zapisu oznaczałaby brak powiadomień dla rodziny.
				try {
					await recordDelivery({ endpoint, userId, outcome, statusCode, triggerKind });
				} catch (error) {
					// biome-ignore lint/suspicious/noConsole: surface delivery-log failures in `wrangler tail`
					console.error("[push] recordDelivery failed", { error: String(error) });
				}
			},
		});
	};
}

export async function notifyNewPost(env: Env, input: NewPostPush): Promise<void> {
	const send = createPushSender(env, "post");
	if (!send) return;

	const subscriptions = await getActiveSubscriptions(input.authorId);
	if (subscriptions.length === 0) return;

	await send(
		subscriptions,
		buildPushPayload({ type: "new_post", authorName: input.authorName, postId: input.postId }),
	);
}

export async function notifyNewComment(env: Env, input: NewCommentPush): Promise<void> {
	if (input.authorId === input.postAuthorId) return;

	const send = createPushSender(env, "comment");
	if (!send) return;

	const subscriptions = await getSubscriptionsByUserId(input.postAuthorId);
	if (subscriptions.length === 0) return;

	await send(
		subscriptions,
		buildPushPayload({
			type: "new_comment",
			authorName: input.authorName,
			postId: input.postId,
			snippet: input.snippet,
		}),
	);
}

/**
 * userIds pochodzą WYŁĄCZNIE z kliknięć w dropdown (frontend przesyła jawną listę) —
 * nigdy z parsowania imienia. To mityguje duplikaty imion (dwaj "Andrzej" → powiadomienie
 * trafia do właściwej osoby z kliknięcia). Ręcznie wpisany `@imię` nie trafia tu w ogóle.
 */
export async function notifyMentions(env: Env, input: MentionsPush): Promise<void> {
	const recipients = [...new Set(input.userIds)].filter((id) => id !== input.actorId);
	if (recipients.length === 0) return;

	const send = createPushSender(env, "mention");
	if (!send) return;

	const subscriptionGroups = await Promise.all(
		recipients.map((id) => getSubscriptionsByUserId(id)),
	);
	const subscriptions = subscriptionGroups.flat();
	if (subscriptions.length === 0) return;

	await send(
		subscriptions,
		buildPushPayload({ type: "mention", actorName: input.actorName, postId: input.postId }),
	);
}

interface SessionsRevokedPush {
	userId: string;
	/** Numery odwołanych sesji — dowiązane subskrypcje trafiają pod nie. */
	sessionIds: string[];
}

/**
 * Powiadomienie o zdalnym wylogowaniu (#264) — wspólna logika dla API członka i admina.
 * Subskrypcja dowiązana do odwoływanej sesji dostaje „Twoje urządzenie zostało
 * wylogowane", a po próbie wysyłki jest usuwana (best-effort — web push nie potwierdza
 * doręczenia; konwencja sprzątania martwych subskrypcji). Sesje bez dowiązania →
 * awaryjny broadcast „Jedno z Twoich urządzeń zostało wylogowane" do pozostałych
 * subskrypcji osoby, żadna nieusunięta. VAPID nieskonfigurowany → cisza i sukces.
 */
export async function notifySessionsRevoked(env: Env, input: SessionsRevokedPush): Promise<void> {
	const send = createPushSender(env, "session_revoked");
	if (!send) return;

	const ids = [...new Set(input.sessionIds)];
	if (ids.length === 0) return;

	const subscriptions = await getSubscriptionsByUserId(input.userId);
	if (subscriptions.length === 0) return;

	const idSet = new Set(ids);
	const boundRevoked = subscriptions.filter((s) => s.sessionId !== null && idSet.has(s.sessionId));
	const rest = subscriptions.filter((s) => !s.sessionId || !idSet.has(s.sessionId));
	const boundSessionIds = new Set(boundRevoked.map((s) => s.sessionId));
	const anyUnboundRevoked = ids.some((id) => !boundSessionIds.has(id));

	if (boundRevoked.length > 0) {
		await send(boundRevoked, buildPushPayload({ type: "session_revoked", current: true }));
		await Promise.allSettled(boundRevoked.map((s) => deleteSubscriptionByEndpoint(s.endpoint)));
	}
	if (anyUnboundRevoked && rest.length > 0) {
		await send(rest, buildPushPayload({ type: "session_revoked", current: false }));
	}
}
