// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconMessageCircle } from "@tabler/icons-react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { addComment, commentKeys, fetchComments } from "@/api/comments";
import { CommentItem } from "@/components/app/comments/comment-item";
import { optimisticCommentMutation } from "@/components/app/comments/optimistic-comments";
import { type Mention, MentionInput } from "@/components/app/shared/mention-input";
import { SkeletonLine } from "@/components/app/shared/post-card-skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { MAX_COMMENT_LENGTH } from "@/db/comments/schema";
import type { Role } from "@/db/identity/table";

interface CommentSectionProps {
	postId: string;
	currentUserId: string;
	/** Imię zalogowanego — trafia do optymistycznego komentarza, zanim odpowie serwer. */
	currentUserName: string;
	currentUserRole: Role;
	/**
	 * Choreografia #147: czy etap `comments` jest odsłonięty. `false` →
	 * szkielety linii (lista i formularz czekają; fetch leci w tle).
	 * Default `true` — użycie poza choreografią pokazuje sekcję od razu.
	 */
	reveal?: boolean;
}

/**
 * Opcje zapytania o komentarze — współdzielone przez CommentSection i stronę
 * posta (#147): ten sam klucz = jeden fetch, a strona odczytuje `isPending`
 * jako gotowość etapu `comments` bez callbacków.
 */
export const commentsQueryOptions = (postId: string) =>
	queryOptions({
		queryKey: commentKeys.list(postId),
		queryFn: () => fetchComments(postId),
	});

export function CommentSection({
	postId,
	currentUserId,
	currentUserName,
	currentUserRole,
	reveal = true,
}: CommentSectionProps) {
	const queryClient = useQueryClient();
	const [newComment, setNewComment] = useState("");
	const [mentions, setMentions] = useState<Mention[]>([]);

	const { data: comments = [] } = useQuery(commentsQueryOptions(postId));

	const optimistic = optimisticCommentMutation(queryClient, postId, {
		id: currentUserId,
		name: currentUserName,
	});

	const mutation = useMutation({
		mutationFn: ({ body, mentions: ms }: { body: string; mentions: Mention[] }) =>
			addComment(postId, { body, mentions: ms }),
		onMutate: async ({ body }) => optimistic.onMutate(body),
		onError: (error, _variables, context) => optimistic.onError(error, context),
		onSuccess: async () => {
			setNewComment("");
			setMentions([]);
			await optimistic.onSuccess();
		},
	});

	if (!reveal) {
		return (
			<section className="space-y-4" aria-busy="true">
				<div className="space-y-4" data-testid="skeleton-comments" aria-hidden="true">
					<SkeletonLine className="h-6 w-36" />
					{Array.from({ length: 3 }, (_, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: statyczna lista dekoracyjna o stałej długości
						<div key={index} className="space-y-2">
							<SkeletonLine className="w-24" />
							<SkeletonLine className="w-full" />
							<SkeletonLine className="w-2/3" />
						</div>
					))}
				</div>
			</section>
		);
	}

	return (
		<section className="space-y-4">
			<h2 className="flex items-center gap-2 font-semibold text-foreground">
				<IconMessageCircle className="size-5" aria-hidden="true" />
				Komentarze ({comments.length})
			</h2>

			<div className="space-y-3">
				{comments.map((comment) => (
					<CommentItem
						key={comment.id}
						comment={comment}
						postId={postId}
						currentUserId={currentUserId}
						currentUserRole={currentUserRole}
					/>
				))}
			</div>

			<div id="new-comment" className="space-y-2">
				{mutation.isError && (
					<Alert variant="destructive">
						<AlertDescription>{mutation.error.message}</AlertDescription>
					</Alert>
				)}
				<MentionInput
					value={newComment}
					onChange={setNewComment}
					onMentionsChange={setMentions}
					currentUserId={currentUserId}
					placeholder="Napisz komentarz... (@aby kogoś oznaczyć)"
					maxLength={MAX_COMMENT_LENGTH}
					rows={2}
				/>
				<div className="flex items-center justify-between">
					<span className="text-xs text-muted-foreground">
						{newComment.length}/{MAX_COMMENT_LENGTH}
					</span>
					<div className="flex items-center gap-2">
						<Button
							className="h-11 sm:h-8"
							onClick={() => {
								mutation.reset();
								// Tylko wspomnienia, których `@imię` nadal figuruje w tekście.
								const validMentions = mentions.filter((m) => newComment.includes(`@${m.name}`));
								mutation.mutate({ body: newComment, mentions: validMentions });
							}}
							disabled={mutation.isPending || !newComment.trim()}
						>
							<Loader loading={mutation.isPending} />
							{mutation.isPending ? "Wysyłanie..." : "Skomentuj"}
						</Button>
					</div>
				</div>
			</div>
		</section>
	);
}
