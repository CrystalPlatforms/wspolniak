// SPDX-License-Identifier: AGPL-3.0-or-later
import type { QueryClient } from "@tanstack/react-query";
import { type CommentThread, commentKeys } from "@/api/comments";
import { postKeys } from "@/api/posts";

interface OptimisticContext {
	previousComments: CommentThread[] | undefined;
}

export function optimisticCommentMutation(
	queryClient: QueryClient,
	postId: string,
	currentUser: { id: string; name: string },
) {
	const queryKey = commentKeys.list(postId);

	return {
		onMutate: async (body: string): Promise<OptimisticContext> => {
			await queryClient.cancelQueries({ queryKey });
			const previousComments = queryClient.getQueryData<CommentThread[]>(queryKey);

			const optimisticComment: CommentThread = {
				id: `optimistic-${Date.now()}`,
				postId,
				authorId: currentUser.id,
				body,
				parentId: null,
				createdAt: new Date().toISOString(),
				updatedAt: new Date().toISOString(),
				author: { id: currentUser.id, name: currentUser.name },
				replies: [],
			};

			queryClient.setQueryData<CommentThread[]>(queryKey, (old = []) => [
				...old,
				optimisticComment,
			]);

			return { previousComments };
		},
		onError: (_error: Error, _body: string, context: OptimisticContext | undefined) => {
			if (context?.previousComments) {
				queryClient.setQueryData(queryKey, context.previousComments);
			}
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey });
			await queryClient.invalidateQueries({ queryKey: postKeys.all });
		},
	};
}
