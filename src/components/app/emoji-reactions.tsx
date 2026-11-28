// SPDX-License-Identifier: AGPL-3.0-or-later
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	fetchMyReaction,
	type MyReaction,
	reactionKeys,
	setReaction,
	unsetReaction,
} from "@/api/reactions";
import type { ReactionTarget } from "@/db/post-reactions/queries";
import type { ReactionType } from "@/db/post-reactions/reaction-types";
import { EmojiReactionPicker } from "./emoji-reaction-picker";

interface EmojiReactionsProps {
	target: ReactionTarget;
}

/**
 * Reakcje 3.0 (#161, rewizja HITL): sam picker — chipsy i liczniki usunięte
 * („kto zareagował" → PostWhoReacted w nagłówku posta). Moja reakcja: emoji na
 * triggerze + zielony ring w pillu (active). Jedna mutacja: null = usunięcie;
 * optimistic update z rollbackem.
 */
export function EmojiReactions({ target }: EmojiReactionsProps) {
	const queryClient = useQueryClient();
	const myKey = reactionKeys.mine(target);

	const { data: myReaction } = useQuery({
		queryKey: myKey,
		queryFn: () => fetchMyReaction(target),
	});

	const mutation = useMutation<
		void,
		Error,
		ReactionType | null,
		{ previous: MyReaction | undefined }
	>({
		mutationFn: (reactionType) =>
			reactionType ? setReaction(target, { reactionType }) : unsetReaction(target),
		onMutate: async (reactionType) => {
			await queryClient.cancelQueries({ queryKey: myKey });
			const previous = queryClient.getQueryData<MyReaction>(myKey);
			const next: MyReaction = reactionType ? { reactionType } : null;
			queryClient.setQueryData<MyReaction>(myKey, next);
			return { previous };
		},
		onError: (_error, _type, context) => {
			if (context?.previous !== undefined) {
				queryClient.setQueryData(myKey, context.previous);
			}
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: myKey });
			// Chipsy liczników (ReactionChips) — odśwież po dodaniu/zdjęciu reakcji.
			queryClient.invalidateQueries({ queryKey: reactionKeys.counts(target) });
		},
	});

	const selected = myReaction?.reactionType;

	const handleSelect = (type: ReactionType) => {
		mutation.mutate(selected === type ? null : type);
	};

	return (
		<div className="inline-flex items-center gap-1" data-slot="emoji-reactions">
			<EmojiReactionPicker onReact={handleSelect} last={selected} active={selected} size="md" />
		</div>
	);
}
