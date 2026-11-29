// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconArrowBackUp } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { addReply, type CommentReply, type CommentThread, commentKeys } from "@/api/comments";
import { postKeys } from "@/api/posts";
import { CommentActions } from "@/components/app/comments/comment-actions";
import { EmojiReactions } from "@/components/app/reactions/emoji-reactions";
import { type Mention, MentionInput } from "@/components/app/shared/mention-input";
import { MentionText } from "@/components/app/shared/mention-text";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { canDeleteComment } from "@/core/authorization";
import { canAddReply } from "@/db/comments/reply-rules";
import { MAX_COMMENT_LENGTH } from "@/db/comments/schema";
import type { Role } from "@/db/identity/table";

interface CommentItemProps {
	comment: CommentThread | CommentReply;
	postId: string;
	currentUserId: string;
	currentUserRole: Role;
}

function formatCommentDate(iso: string): string {
	return new Date(iso).toLocaleDateString("pl-PL", {
		day: "numeric",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export function CommentItem({ comment, postId, currentUserId, currentUserRole }: CommentItemProps) {
	const queryClient = useQueryClient();
	const [showReplyForm, setShowReplyForm] = useState(false);
	const [replyBody, setReplyBody] = useState("");
	const [replyMentions, setReplyMentions] = useState<Mention[]>([]);

	const isTopLevel = comment.parentId === null;
	const canManage = canDeleteComment({ userId: currentUserId, role: currentUserRole }, comment);
	// Odpowiedzi niosą tylko komentarze główne — pole istnieje wyłącznie w wątku.
	const replies = "replies" in comment ? comment.replies : [];
	const replyAllowed = isTopLevel && canAddReply(replies.length);

	const replyMutation = useMutation({
		mutationFn: ({ body, mentions }: { body: string; mentions: Mention[] }) =>
			addReply(postId, comment.id, { body, mentions }),
		onSuccess: async () => {
			setReplyBody("");
			setReplyMentions([]);
			setShowReplyForm(false);
			await queryClient.invalidateQueries({ queryKey: commentKeys.list(postId) });
			// Odpowiedź liczy się do licznika komentarzy posta w widoku posta.
			await queryClient.invalidateQueries({ queryKey: postKeys.detail(postId) });
		},
	});

	return (
		<div
			className={
				isTopLevel
					? "rounded-md border border-border bg-muted/50 p-3"
					: "rounded-md bg-background/40 p-2"
			}
		>
			<div className="mb-1 flex items-center gap-2">
				<span className="text-sm font-medium text-foreground">{comment.author.name}</span>
				<time className="text-xs text-muted-foreground" dateTime={comment.createdAt}>
					{formatCommentDate(comment.createdAt)}
				</time>
				{isTopLevel && replies.length > 0 && (
					<span className="text-xs text-muted-foreground">
						{replies.length} {replies.length === 1 ? "odpowiedź" : "odpowiedzi"}
					</span>
				)}
				<div className="ml-auto flex items-center gap-1">
					{isTopLevel && replyAllowed && (
						<button
							type="button"
							aria-label="Odpowiedz"
							title="Odpowiedz"
							onClick={() => {
								replyMutation.reset();
								setShowReplyForm((v) => !v);
							}}
							className="inline-flex items-center gap-1 rounded-md px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
						>
							<IconArrowBackUp className="h-5 w-5" aria-hidden="true" />
						</button>
					)}
					{canManage && (
						<CommentActions postId={postId} commentId={comment.id} body={comment.body} />
					)}
				</div>
			</div>
			<MentionText
				text={comment.body}
				className="whitespace-pre-wrap break-words text-sm text-foreground"
			/>

			{currentUserId && (
				<div className="mt-2 flex items-center gap-2">
					<EmojiReactions target={{ kind: "comment", postId, commentId: comment.id }} />
				</div>
			)}

			{showReplyForm && replyAllowed && (
				<div className="mt-2 space-y-2">
					{replyMutation.isError && (
						<Alert variant="destructive">
							<AlertDescription>{replyMutation.error.message}</AlertDescription>
						</Alert>
					)}
					<MentionInput
						value={replyBody}
						onChange={setReplyBody}
						onMentionsChange={setReplyMentions}
						currentUserId={currentUserId}
						placeholder="Napisz odpowiedź... (@aby kogoś oznaczyć)"
						maxLength={MAX_COMMENT_LENGTH}
						rows={2}
					/>
					<div className="flex items-center justify-between">
						<span className="text-xs text-muted-foreground">
							{replyBody.length}/{MAX_COMMENT_LENGTH}
						</span>
						<div className="flex gap-2">
							<Button
								variant="outline"
								size="sm"
								className="h-8"
								onClick={() => {
									setShowReplyForm(false);
									setReplyBody("");
									setReplyMentions([]);
									replyMutation.reset();
								}}
							>
								Anuluj
							</Button>
							<Button
								size="sm"
								className="h-8"
								onClick={() => {
									replyMutation.reset();
									const validMentions = replyMentions.filter((m) =>
										replyBody.includes(`@${m.name}`),
									);
									replyMutation.mutate({ body: replyBody, mentions: validMentions });
								}}
								disabled={replyMutation.isPending || !replyBody.trim()}
							>
								<Loader loading={replyMutation.isPending} />
								{replyMutation.isPending ? "Wysyłanie..." : "Wyślij"}
							</Button>
						</div>
					</div>
				</div>
			)}

			{isTopLevel && replies.length > 0 && (
				<div className="mt-3 space-y-2 border-l border-border pl-3">
					{replies.map((reply) => (
						<CommentItem
							key={reply.id}
							comment={reply}
							postId={postId}
							currentUserId={currentUserId}
							currentUserRole={currentUserRole}
						/>
					))}
				</div>
			)}
		</div>
	);
}
