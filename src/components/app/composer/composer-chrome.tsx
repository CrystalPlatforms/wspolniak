// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconArrowLeft, IconChartBar, IconMapPin, IconPaperclip } from "@tabler/icons-react";
import { type FormEvent, type ReactNode, useRef } from "react";
import { ComposerAttachmentsGrid } from "@/components/app/composer/composer-image-grid";
import type { LocationDraft } from "@/components/app/composer/composer-location-section";
import type { ComposerVideo } from "@/components/app/composer/composer-rules";
import { MAX_IMAGE_BYTES } from "@/components/app/composer/composer-rules";
import { OversizedImageDialog } from "@/components/app/composer/oversized-image-dialog";
import { PostDescriptionField } from "@/components/app/composer/post-description-field";
import type { ComposerAttachments } from "@/components/app/composer/use-composer-attachments";
import {
	PUBLISH_BAR_DURATION_MS,
	type VideoPublishProgress,
} from "@/components/app/composer/use-publish-post";
import type { Mention } from "@/components/app/shared/mention-input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import type { ImageUploadProgress } from "@/images/upload";
import { cn } from "@/lib/utils";

interface ComposerHeaderProps {
	/** Tytuł ekranu: „Nowy post” albo „Edytuj post”. */
	title: string;
	/** Strzałka powrotu — bez callbacku sam tytuł (tworzenie posta). */
	onBack?: () => void;
	/** Podpis strzałki (czytniki ekranu, tooltip). */
	backLabel?: string;
}

/**
 * Nagłówek kompozytora (reviza #187): strzałka powrotu i tytuł. Rysuje go forma,
 * więc tworzenie i edycja posta mają identyczny nagłówek (#251).
 */
export function ComposerHeader({ title, onBack, backLabel }: ComposerHeaderProps) {
	return (
		<div className="mb-2 flex items-center gap-4">
			{onBack && (
				<button
					type="button"
					onClick={onBack}
					aria-label={backLabel}
					className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
					title={backLabel}
				>
					<IconArrowLeft className="h-5 w-5" aria-hidden="true" />
				</button>
			)}
			<h1 className="text-2xl font-bold text-foreground">{title}</h1>
		</div>
	);
}

/**
 * Przycisk paska dodawania: ikona + napis, trzy w jednej linii (mobile też).
 * Na mobile krótkie napisy: Załączniki / Ankieta / Położenie (reviza usera);
 * desktop pełne: Dodaj załączniki / Dodaj ankietę / Dodaj położenie.
 */
function ToolbarAction({
	label,
	labelMobile,
	icon: Icon,
	onClick,
	hasPopup,
	disabled,
	unavailableReason,
}: {
	label: string;
	labelMobile: string;
	icon: typeof IconPaperclip;
	onClick: () => void;
	hasPopup?: boolean;
	disabled?: boolean;
	/** Przycisk niedostępny (np. ankieta w edycji posta): wyszarzony, z tą podpowiedzią. */
	unavailableReason?: string;
}) {
	const unavailable = unavailableReason !== undefined;
	return (
		<button
			type="button"
			aria-label={label}
			aria-haspopup={hasPopup && !unavailable ? "dialog" : undefined}
			// aria-disabled zamiast disabled: przycisk zostaje osiągalny dla czytników
			// ekranu i pokazuje podpowiedź, a klik nic nie robi.
			aria-disabled={unavailable ? true : undefined}
			title={unavailable ? unavailableReason : label}
			onClick={() => {
				if (!unavailable) onClick();
			}}
			disabled={disabled}
			className={cn(
				"flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md border border-input bg-background px-2 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent sm:py-2 sm:text-sm",
				unavailable && "cursor-not-allowed opacity-50",
			)}
		>
			<Icon className="size-4 shrink-0" aria-hidden="true" />
			<span className="truncate sm:hidden">{labelMobile}</span>
			<span className="hidden truncate sm:inline">{label}</span>
		</button>
	);
}

interface ComposerToolbarProps {
	/** Wybór z wybierarki „Dodaj załączniki” — wszystkie typy; podział robi forma. */
	onPickAttachments: (files: File[]) => void;
	onAddPoll?: () => void;
	/**
	 * Ankieta niedostępna (edycja opublikowanego posta) — „Dodaj ankietę” zostaje
	 * w pasku, ale jest wyszarzony z tą podpowiedzią i nic nie robi.
	 */
	pollUnavailableReason?: string;
	onAddLocation: () => void;
	disabled?: boolean;
}

/**
 * Pasek dodawania kompozytora (reviza usera): trzy przyciski z napisami w jednej
 * linii (mobile też, krótkie napisy na małych ekranach) i jedna ukryta wybierarka.
 * „Dodaj załączniki” otwiera od razu wybierarkę plików — bez osobnych okien.
 */
export function ComposerToolbar({
	onPickAttachments,
	onAddPoll,
	pollUnavailableReason,
	onAddLocation,
	disabled = false,
}: ComposerToolbarProps) {
	const inputRef = useRef<HTMLInputElement>(null);

	return (
		<div role="toolbar" aria-label="Dodaj do posta" className="flex items-stretch gap-1.5">
			{/* Bez `accept`: wybierarka pokazuje WSZYSTKIE pliki (.apk, .md itd. —
			    reviza usera); podział i odrzucenia (wideo na YouTube, reszta do R2,
			    limity rozmiaru/liczby) robi splitAttachmentFiles. */}
			<input
				ref={inputRef}
				type="file"
				multiple
				onChange={(e) => {
					const incoming = Array.from(e.target.files ?? []);
					e.target.value = "";
					if (incoming.length > 0) onPickAttachments(incoming);
				}}
				// #250: hint limitu — czytany przez czytniki ekranu i pokazywany
				// jako tooltip; w natywnym pickerze iOS/Android limit komunikuje
				// Toast wrappera Androida (MainActivity.onShowFileChooser).
				title="Wybierz do 10 zdjęć"
				className="hidden"
			/>
			<ToolbarAction
				label="Dodaj załączniki"
				labelMobile="Załączniki"
				icon={IconPaperclip}
				onClick={() => inputRef.current?.click()}
				disabled={disabled}
			/>
			<ToolbarAction
				label="Dodaj ankietę"
				labelMobile="Ankieta"
				icon={IconChartBar}
				onClick={() => onAddPoll?.()}
				hasPopup
				disabled={disabled}
				unavailableReason={pollUnavailableReason}
			/>
			<ToolbarAction
				label="Dodaj położenie"
				labelMobile="Położenie"
				icon={IconMapPin}
				onClick={onAddLocation}
				hasPopup
				disabled={disabled}
			/>
		</div>
	);
}

export interface ComposerSubmitButtonProps {
	isSubmitting: boolean;
	canSubmit: boolean;
	/** Postęp wgrywania wideo — label „Wideo 1/2 — 45%”. */
	uploadProgress: VideoPublishProgress | null;
	/** Postęp wgrywania zdjęć z realnych bajtów („Zdjęcie i/N — x%”) — issue #203. */
	imageProgress: ImageUploadProgress | null;
	/** Zmierzona przepustowość zdjęcia spadła poniżej progu wolnego łącza (issue #203) — ostrzeżenie, które nie blokuje wysyłki. */
	isSlowUpload?: boolean;
	/** Napis w spoczynku: „Opublikuj” albo „Zapisz zmiany”. */
	idleLabel: string;
	/** Napis podczas wysyłki: „Publikowanie...” albo „Zapisywanie...”. */
	busyLabel: string;
}

/** Postęp wysyłki, który forma dostaje z hooka publikacji/zapisu — wspólne dla obu formularzy. */
export type ComposerProgressProps = Partial<
	Pick<ComposerSubmitButtonProps, "uploadProgress" | "imageProgress" | "isSlowUpload">
>;

/**
 * Przycisk wysyłki kompozytora (publikacja i zapis edycji — #251): pasek
 * postępu, biały Loader i napis wg fazy (zdjęcia/wideo); nad przyciskiem, przy
 * wolnym łączu, ostrzeżenie, które nie blokuje wysyłki.
 */
export function ComposerSubmitButton({
	isSubmitting,
	canSubmit,
	uploadProgress,
	imageProgress,
	isSlowUpload = false,
	idleLabel,
	busyLabel,
}: ComposerSubmitButtonProps) {
	return (
		<>
			{isSubmitting && isSlowUpload ? (
				<output className="block text-sm text-muted-foreground">
					Masz wolne połączenie internetowe. Przesyłanie zdjęć może potrwać dłużej.
				</output>
			) : null}
			<Button
				type="submit"
				className={cn(
					"relative h-11 w-full overflow-hidden sm:h-9",
					// W trakcie wysyłki przycisk na niebiesko (Secondary #0c275f),
					// żeby biały Loader nie zlewał się z zielonym tłem (reviza usera).
					isSubmitting && "bg-[#0c275f] text-white hover:bg-[#0c275f]/90",
				)}
				disabled={!canSubmit}
			>
				{isSubmitting ? (
					<>
						{/* Czas animacji = PUBLISH_BAR_DURATION_MS (jedyne źródło), stąd styl inline zamiast klasy. */}
						<span
							aria-hidden
							className="absolute inset-0 origin-left animate-[publish-indeterminate_ease-out_forwards] bg-primary-foreground/20"
							style={{ animationDuration: `${PUBLISH_BAR_DURATION_MS}ms` }}
						/>
						{/* "Opatentowany" Loader — biały (inline style wygrywa z loader.css). */}
						<Loader loading size={4} color="#FFFFFF" className="relative mr-2" />
					</>
				) : null}
				<span className="relative">
					{isSubmitting
						? imageProgress
							? `Zdjęcie ${imageProgress.fileIndex + 1}/${imageProgress.total} — ${imageProgress.percent}%`
							: uploadProgress
								? `Wgrywanie wideo ${uploadProgress.videoIndex + 1}/${uploadProgress.total}…`
								: busyLabel
						: idleLabel}
				</span>
			</Button>
		</>
	);
}

interface ComposerLayoutProps {
	title: string;
	onBack?: () => void;
	backLabel?: string;
	onSubmit: (event: FormEvent<HTMLFormElement>) => void;
	description: {
		value: string;
		onChange: (value: string) => void;
		onMentionsChange: (mentions: Mention[]) => void;
	};
	attachments: ComposerAttachments;
	toolbar: Pick<ComposerToolbarProps, "onAddPoll" | "pollUnavailableReason" | "onAddLocation">;
	/** Kafelki ankiety i położenia oraz ewentualna własna obsługa wideo (edycja: potwierdzenie usunięcia). */
	grid: {
		poll: { question: string } | null;
		onEditPoll: () => void;
		onRemovePoll?: () => void;
		location: LocationDraft | null;
		onEditLocation: () => void;
		onRemoveLocation: () => void;
		onRemoveVideo?: (video: ComposerVideo) => void;
		onReorderVideos?: (keys: string[]) => void;
	};
	submit: ComposerSubmitButtonProps;
	/** Dialogi formularza (ankieta, położenie, potwierdzenia) — nad przyciskiem wysyłki. */
	children?: ReactNode;
}

/**
 * Rama obu formularzy kompozytora (tworzenie i edycja, #251): nagłówek, alert
 * z błędem, pole opisu, pasek dodawania, siatka załączników, dialog „za duże
 * zdjęcie” i przycisk wysyłki. Forma dokłada tylko własne dialogi i decyzje
 * przy wysyłce.
 */
export function ComposerLayout({
	title,
	onBack,
	backLabel,
	onSubmit,
	description,
	attachments,
	toolbar,
	grid,
	submit,
	children,
}: ComposerLayoutProps) {
	const { media, videos, files } = attachments;
	const oversizedItem = media.find((item) => item.id === attachments.oversizedId) ?? null;
	const showGrid =
		media.length > 0 ||
		videos.length > 0 ||
		files.length > 0 ||
		grid.poll !== null ||
		grid.location !== null;

	return (
		<form onSubmit={onSubmit} className="space-y-4">
			<ComposerHeader title={title} onBack={onBack} backLabel={backLabel} />

			{attachments.error && (
				<Alert variant="destructive">
					<AlertDescription>{attachments.error}</AlertDescription>
				</Alert>
			)}

			<div className="space-y-2">
				<PostDescriptionField
					value={description.value}
					onChange={description.onChange}
					onMentionsChange={description.onMentionsChange}
				/>
			</div>

			<ComposerToolbar
				onPickAttachments={attachments.pickAttachments}
				onAddPoll={toolbar.onAddPoll}
				pollUnavailableReason={toolbar.pollUnavailableReason}
				onAddLocation={toolbar.onAddLocation}
				disabled={submit.isSubmitting}
			/>

			{showGrid && (
				<ComposerAttachmentsGrid
					images={media}
					onImagesChange={attachments.setMedia}
					onOpenDetails={attachments.openOversized}
					videos={videos}
					onRemoveVideo={grid.onRemoveVideo ?? attachments.removeVideo}
					onReorderVideos={grid.onReorderVideos}
					files={files}
					onRemoveFile={attachments.removeFile}
					poll={grid.poll}
					onEditPoll={grid.onEditPoll}
					onRemovePoll={grid.onRemovePoll}
					location={grid.location}
					onEditLocation={grid.onEditLocation}
					onRemoveLocation={grid.onRemoveLocation}
				/>
			)}

			{children}

			{/* Dialog "za duże zdjęcie" (issue #200): błąd + akcja zmniejszenia. */}
			<OversizedImageDialog
				file={oversizedItem?.file ?? null}
				limitMb={MAX_IMAGE_BYTES / (1024 * 1024)}
				open={oversizedItem !== null}
				onOpenChange={(open) => {
					if (!open) attachments.closeOversized();
				}}
				onShrunk={(shrunkFile) => {
					if (oversizedItem) attachments.replaceMediaFile(oversizedItem.id, shrunkFile);
					attachments.closeOversized();
				}}
			/>

			<ComposerSubmitButton {...submit} />
		</form>
	);
}
