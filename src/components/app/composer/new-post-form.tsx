// SPDX-License-Identifier: AGPL-3.0-or-later
import { type FormEvent, useEffect, useMemo, useState } from "react";
import {
	ComposerLayout,
	type ComposerProgressProps,
} from "@/components/app/composer/composer-chrome";
import {
	ComposerLocationDialog,
	type LocationDraft,
	resolveLocationDraft,
} from "@/components/app/composer/composer-location-section";
import {
	ComposerPollDialog,
	type PollDraft,
	resolvePollDraft,
} from "@/components/app/composer/composer-poll-section";
import {
	composerSubmitProblem,
	hasComposerContent,
	isPendingVideo,
	mentionsInText,
	newPostFiles,
	type PendingVideo,
} from "@/components/app/composer/composer-rules";
import { useComposerAttachments } from "@/components/app/composer/use-composer-attachments";
import type { Mention } from "@/components/app/shared/mention-input";
import { maybeIngestSharedFiles } from "@/lib/android-bridge";
import { takePendingFiles } from "@/lib/waiting-room";

interface NewPostFormProps extends ComposerProgressProps {
	onSubmit: (data: {
		description: string;
		files: File[];
		/** Wideo z kompozytora czekające na upload do YouTube. */
		pendingVideos: PendingVideo[];
		mentions: Mention[];
		/** Ankieta (#241) — walidowana schematem wysyłki; null/undefined = brak. */
		poll?: { question: string; options: string[] } | null;
		/** Lokalizacja (#242) — walidowana schematem wysyłki; null/undefined = brak. */
		location?: { lat: number; lng: number; label?: string } | null;
		/** Pliki (#243) — lecą do R2 przy publikacji (max 5 × 19 MB, bez wideo). */
		postFiles?: File[];
	}) => void;
	isSubmitting: boolean;
	/** Wstępnie wypełniony opis (np. szablon "Zaproponuj datę", #163). */
	initialDescription?: string;
}

export function NewPostForm({
	onSubmit,
	isSubmitting,
	uploadProgress = null,
	initialDescription,
	isSlowUpload = false,
	imageProgress = null,
}: NewPostFormProps) {
	const [description, setDescription] = useState(initialDescription ?? "");
	const [mentions, setMentions] = useState<Mention[]>([]);
	const attachments = useComposerAttachments();
	/** Zapisane szkice (kafelki w siatce); edycja przez dialogi. */
	const [pollDraft, setPollDraft] = useState<PollDraft | null>(null);
	const [locationDraft, setLocationDraft] = useState<LocationDraft | null>(null);
	const [pollDialogOpen, setPollDialogOpen] = useState(false);
	const [locationDialogOpen, setLocationDialogOpen] = useState(false);

	// Prefill „Zaproponuj datę" (reviza #245): search/initialDescription może
	// przyjść DO formularza (hydratacja SSR, preload trasy), a edytor WYSIWYG
	// jest uncontrolled (initial markdown = useRef przy montażu) — późno
	// przybyły szablon wstrzykujemy przez setDescription, a zmiana value
	// wraca do edytora jego zewnętrznym synciem (setMarkdown).
	useEffect(() => {
		if (initialDescription) {
			setDescription(initialDescription);
		}
	}, [initialDescription]);

	// Poczekalnia plików (Android Wrapper F1, #220): jedyny odbiór, raz przy
	// montażu — najpierw mostek Androida (F3 #222) wkłada udostępnione pliki,
	// potem przechodzą przez te same limity i podział co ręczny wybór.
	const { pickAttachments } = attachments;
	useEffect(() => {
		let cancelled = false;
		void (async () => {
			await maybeIngestSharedFiles();
			if (cancelled) return;
			const pending = takePendingFiles();
			if (pending.length > 0) pickAttachments(pending);
		})();
		return () => {
			cancelled = true;
		};
	}, [pickAttachments]);

	const canSubmit = useMemo(
		() =>
			hasComposerContent({
				description,
				images: attachments.media.length,
				videos: attachments.videos.length,
				files: attachments.files.length,
				hasPoll: pollDraft !== null,
				hasLocation: locationDraft !== null,
			}) && !isSubmitting,
		[
			attachments.files.length,
			attachments.media.length,
			attachments.videos.length,
			description,
			isSubmitting,
			locationDraft,
			pollDraft,
		],
	);

	const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		// Szkice są walidowane przy zapisie w dialogu — tu tylko ostatnia linia obrony.
		const poll = resolvePollDraft(pollDraft);
		const location = resolveLocationDraft(locationDraft);
		const problem = composerSubmitProblem({
			description,
			media: attachments.media,
			draftError: poll.error ?? location.error,
			hasContent: hasComposerContent({
				description,
				images: attachments.media.length,
				videos: attachments.videos.length,
				files: attachments.files.length,
				hasPoll: poll.poll !== null,
				hasLocation: location.location !== null,
			}),
		});
		if (problem) {
			attachments.setError(problem.message);
			if (problem.oversizedId) attachments.openOversized(problem.oversizedId);
			return;
		}
		onSubmit({
			description,
			files: attachments.media.flatMap((item) => (item.file ? [item.file] : [])),
			pendingVideos: attachments.videos.filter(isPendingVideo),
			mentions: mentionsInText(mentions, description),
			poll: poll.poll,
			location: location.location,
			postFiles: newPostFiles(attachments.files),
		});
	};

	return (
		<ComposerLayout
			title="Nowy post"
			onSubmit={handleSubmit}
			description={{ value: description, onChange: setDescription, onMentionsChange: setMentions }}
			attachments={attachments}
			toolbar={{
				onAddPoll: () => setPollDialogOpen(true),
				onAddLocation: () => setLocationDialogOpen(true),
			}}
			grid={{
				poll: pollDraft,
				onEditPoll: () => setPollDialogOpen(true),
				onRemovePoll: () => setPollDraft(null),
				location: locationDraft,
				onEditLocation: () => setLocationDialogOpen(true),
				onRemoveLocation: () => setLocationDraft(null),
			}}
			submit={{
				isSubmitting,
				canSubmit,
				uploadProgress,
				imageProgress,
				isSlowUpload,
				idleLabel: "Opublikuj",
				busyLabel: "Publikowanie...",
			}}
		>
			<ComposerPollDialog
				open={pollDialogOpen}
				onOpenChange={setPollDialogOpen}
				value={pollDraft}
				onSave={setPollDraft}
			/>
			<ComposerLocationDialog
				open={locationDialogOpen}
				onOpenChange={setLocationDialogOpen}
				value={locationDraft}
				onSave={setLocationDraft}
			/>
		</ComposerLayout>
	);
}
