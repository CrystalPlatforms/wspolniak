// SPDX-License-Identifier: AGPL-3.0-or-later
import { type FormEvent, useMemo, useState } from "react";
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
	type ComposerVideo,
	composerSubmitProblem,
	hasComposerContent,
	type MediaItem,
	mentionsInText,
	type PostFileItem,
	toExistingPostFile,
	toExistingVideo,
} from "@/components/app/composer/composer-rules";
import { useComposerAttachments } from "@/components/app/composer/use-composer-attachments";
import { PostPollSummary } from "@/components/app/posts/post-poll";
import type { Mention } from "@/components/app/shared/mention-input";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import type { PostFileEntry } from "@/db/post-files/schema";
import type { PostLocationPayload, PostVideoEntry } from "@/db/posts/schema";
import { getImageUrl } from "@/images/client";

export interface ExistingImage {
	id: string;
	cfImageId: string;
}

/** Stan edytowanego posta tak, jak zostawił go użytkownik na siatce (zob. `SavePostEditInput`). */
export interface EditPostSubmitInput {
	description: string;
	mentions: Mention[];
	/** Siatka zdjęć w kolejności: istniejące (`existingId`) + nowe pliki. */
	media: MediaItem[];
	/** Wideo w kolejności odtwarzania: istniejące wpisy + nowe do wgrania. */
	videos: ComposerVideo[];
	/** Pliki w kolejności: istniejące + nowe. */
	files: PostFileItem[];
	/** undefined = nietknięta, null = usunięta z posta, obiekt = nowa. */
	location: PostLocationPayload | null | undefined;
}

interface EditPostFormProps extends ComposerProgressProps {
	description: string | null;
	existingImages: ExistingImage[];
	imageAccountHash: string;
	/** Ankieta posta (#241) — po publikacji tylko do czytania. */
	initialPoll?: { question: string; options: string[] } | null;
	/** Lokalizacja posta (#242) — edytowalna: zmiana pinezki/etykiety albo usunięcie. */
	initialLocation?: { lat: number; lng: number; label?: string } | null;
	/** Załączniki posta (#243) — można usuwać istniejące i dokładać nowe. */
	initialFiles?: PostFileEntry[];
	/** Wideo posta — wchodzą do wspólnej listy (reorder + remove, Video v2 F3 #197). */
	initialVideos?: PostVideoEntry[];
	onSubmit: (data: EditPostSubmitInput) => void;
	isSubmitting: boolean;
	/** Strzałka „Wróć do posta" w nagłówku (rysowanym przez formie, jak w kompozytorze). */
	onBack?: () => void;
}

/**
 * Formularz edycji posta — ten sam kompozytor co tworzenie (#251): nagłówek,
 * pasek dodawania z jedną wybierarką, jednolita siatka kafelków i przycisk.
 * Rzeczy już istniejące w poście (zdjęcia, wideo, pliki, położenie) stoją na
 * siatce obok nowo dodanych; ankieta jest tylko do odczytu. Krzyżyk istniejącego
 * wideo żąda potwierdzenia — usunięcie z YouTube robi serwer przy zapisie.
 */
export function EditPostForm({
	description: initialDescription,
	existingImages,
	imageAccountHash,
	initialPoll = null,
	initialLocation = null,
	initialFiles = [],
	initialVideos = [],
	onSubmit,
	isSubmitting,
	onBack,
	uploadProgress = null,
	isSlowUpload = false,
	imageProgress = null,
}: EditPostFormProps) {
	const [description, setDescription] = useState(initialDescription ?? "");
	const [mentions, setMentions] = useState<Mention[]>([]);
	const attachments = useComposerAttachments({
		media: existingImages.map((img) => ({
			id: img.id,
			existingId: img.id,
			preview: getImageUrl({
				accountHash: imageAccountHash,
				cfImageId: img.cfImageId,
				variant: "thumbnail",
			}),
		})),
		videos: initialVideos.map(toExistingVideo),
		files: initialFiles.map(toExistingPostFile),
	});
	/** Lokalizacja (#242): szkic + flaga dotknięcia — bez dotknięcia PATCH nie wysyła pola. */
	const [locationDraft, setLocationDraft] = useState<LocationDraft | null>(
		initialLocation
			? { lat: initialLocation.lat, lng: initialLocation.lng, label: initialLocation.label ?? "" }
			: null,
	);
	const [locationTouched, setLocationTouched] = useState(false);
	const [locationDialogOpen, setLocationDialogOpen] = useState(false);
	const [pollDialogOpen, setPollDialogOpen] = useState(false);
	/** Istniejące wideo do usunięcia — czeka na potwierdzenie w dialogu. */
	const [removalCandidate, setRemovalCandidate] = useState<ComposerVideo | null>(null);

	const hasContent = useMemo(
		() =>
			hasComposerContent({
				description,
				images: attachments.media.length,
				videos: attachments.videos.length,
				files: attachments.files.length,
				hasPoll: initialPoll !== null,
				hasLocation: locationDraft !== null,
			}),
		[
			attachments.files.length,
			attachments.media.length,
			attachments.videos.length,
			description,
			initialPoll,
			locationDraft,
		],
	);
	const canSubmit = useMemo(() => hasContent && !isSubmitting, [hasContent, isSubmitting]);

	/** Nowego wideo nie ma czego potwierdzać; istniejące czeka na „Usuń" w dialogu. */
	const requestRemoveVideo = (video: ComposerVideo) => {
		if (video.kind === "existing") setRemovalCandidate(video);
		else attachments.removeVideo(video);
	};

	const confirmRemoveVideo = () => {
		if (!removalCandidate) return;
		attachments.removeVideo(removalCandidate);
		setRemovalCandidate(null);
	};

	const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const location = locationTouched ? resolveLocationDraft(locationDraft) : null;
		const problem = composerSubmitProblem({
			description,
			media: attachments.media,
			draftError: location?.error ?? null,
			hasContent,
		});
		if (problem) {
			attachments.setError(problem.message);
			if (problem.oversizedId) attachments.openOversized(problem.oversizedId);
			return;
		}
		onSubmit({
			description,
			mentions: mentionsInText(mentions, description),
			media: attachments.media,
			videos: attachments.videos,
			files: attachments.files,
			location: location?.location,
		});
	};

	return (
		<ComposerLayout
			title="Edytuj post"
			onBack={onBack}
			backLabel="Wróć do posta"
			onSubmit={handleSubmit}
			description={{ value: description, onChange: setDescription, onMentionsChange: setMentions }}
			attachments={attachments}
			toolbar={{
				onAddLocation: () => setLocationDialogOpen(true),
				pollUnavailableReason: "Ankiety nie można dodać ani zmienić po opublikowaniu posta",
			}}
			grid={{
				poll: initialPoll ? { question: initialPoll.question } : null,
				onEditPoll: () => setPollDialogOpen(true),
				onRemoveVideo: requestRemoveVideo,
				onReorderVideos: attachments.reorderVideos,
				location: locationDraft,
				onEditLocation: () => setLocationDialogOpen(true),
				onRemoveLocation: () => {
					setLocationDraft(null);
					setLocationTouched(true);
				},
			}}
			submit={{
				isSubmitting,
				canSubmit,
				uploadProgress,
				imageProgress,
				isSlowUpload,
				idleLabel: "Zapisz zmiany",
				busyLabel: "Zapisywanie...",
			}}
		>
			{/* Lokalizacja (#242, reviza usera): dialog z mapą, kafelek edytuje się po kliku. */}
			<ComposerLocationDialog
				open={locationDialogOpen}
				onOpenChange={setLocationDialogOpen}
				value={locationDraft}
				onSave={(draft) => {
					setLocationDraft(draft);
					setLocationTouched(true);
				}}
			/>

			{/* Ankieta (#241): po publikacji tylko do odczytu — kafelek pokazuje treść. */}
			<Dialog open={pollDialogOpen} onOpenChange={setPollDialogOpen}>
				<DialogContent className="sm:max-w-md" aria-describedby={undefined}>
					<DialogHeader>
						<DialogTitle>Ankieta</DialogTitle>
					</DialogHeader>
					{initialPoll && <PostPollSummary poll={initialPoll} />}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={() => setPollDialogOpen(false)}>
							Zamknij
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Confirm usunięcia istniejącego wideo (us story 13, #197). */}
			<Dialog
				open={removalCandidate !== null}
				onOpenChange={(open) => !open && setRemovalCandidate(null)}
			>
				<DialogContent className="sm:max-w-sm" aria-describedby={undefined}>
					<DialogHeader>
						<DialogTitle>Usunąć wideo?</DialogTitle>
					</DialogHeader>
					<p className="text-sm text-muted-foreground">
						„{removalCandidate?.kind === "existing" ? removalCandidate.entry.title : ""}" zostanie
						usunięte z posta i z YouTube. Tej operacji nie można cofnąć.
					</p>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={() => setRemovalCandidate(null)}>
							Anuluj
						</Button>
						<Button type="button" variant="destructive" onClick={confirmRemoveVideo}>
							Usuń
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</ComposerLayout>
	);
}
