// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconArrowLeft, IconPhotoPlus, IconX } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { MAX_ALBUM_TITLE_LENGTH } from "@/db/albums/schema";
import { cn } from "@/lib/utils";

export interface NewAlbumSubmitData {
	title: string;
	files: File[];
}

interface NewAlbumFormProps {
	onSubmit: (data: NewAlbumSubmitData) => void;
	isSubmitting: boolean;
	onBack?: () => void;
}

/**
 * Tworzenie albumu jako PODSTRONA zamiast dialogu (reviza #187) — układ
 * wzorowany na kompozytorze posta (/app/new): nagłówek ze strzałką, mniejszy
 * input tytułu, przycisk wyboru plików z ikoną i podglądy zdjęć. Bez
 * formatowania i bez wspomnień — album ma tylko tytuł.
 */
export function NewAlbumForm({ onSubmit, isSubmitting, onBack }: NewAlbumFormProps) {
	const [title, setTitle] = useState("");
	const [files, setFiles] = useState<File[]>([]);
	const [previews, setPreviews] = useState<string[]>([]);
	const [error, setError] = useState<string | null>(null);
	const imageInputRef = useRef<HTMLInputElement>(null);

	function handleFilesChange(fileList: FileList | null) {
		const incoming = Array.from(fileList ?? []);
		if (incoming.length === 0) return;
		const merged = [...files, ...incoming];
		setFiles(merged);
		setPreviews(merged.map((f) => URL.createObjectURL(f)));
		if (imageInputRef.current) imageInputRef.current.value = "";
	}

	function removePhoto(index: number) {
		const merged = files.filter((_, i) => i !== index);
		setFiles(merged);
		setPreviews(merged.map((f) => URL.createObjectURL(f)));
	}

	function handleSubmit(event: React.FormEvent) {
		event.preventDefault();
		if (title.trim().length === 0) {
			setError("Podaj tytuł albumu");
			return;
		}
		if (files.length === 0) {
			setError("Dodaj co najmniej jedno zdjęcie");
			return;
		}
		setError(null);
		onSubmit({ title: title.trim(), files });
	}

	return (
		<form onSubmit={handleSubmit} className="space-y-4">
			<div className="mb-2 flex items-center gap-4">
				{onBack && (
					<button
						type="button"
						onClick={onBack}
						className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
						title="Wróć do albumów"
					>
						<IconArrowLeft className="h-5 w-5" aria-hidden="true" />
					</button>
				)}
				<h1 className="text-2xl font-bold text-foreground">Nowy album</h1>
			</div>

			{error && (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			)}

			<div className="space-y-2">
				<Label htmlFor="album-title">Tytuł</Label>
				<Input
					id="album-title"
					value={title}
					onChange={(e) => setTitle(e.target.value)}
					placeholder="np. Wakacje 2026"
					maxLength={MAX_ALBUM_TITLE_LENGTH}
				/>
			</div>

			<div>
				<input
					ref={imageInputRef}
					type="file"
					accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
					multiple
					onChange={(e) => handleFilesChange(e.target.files)}
					className="hidden"
				/>
				<Button
					type="button"
					variant="outline"
					className="h-11 w-full sm:h-9"
					onClick={() => imageInputRef.current?.click()}
					title={files.length > 0 ? `${files.length} zdjęć` : "Dodaj zdjęcia"}
				>
					<IconPhotoPlus className="h-5 w-5" aria-hidden="true" />
					Dodaj zdjęcia {files.length > 0 ? `(${files.length})` : ""}
				</Button>

				{previews.length > 0 && (
					<div className="mt-3 grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
						{previews.map((preview, index) => (
							<div
								// biome-ignore lint/suspicious/noArrayIndexKey: podgląd statyczny, usuwanie po indeksie
								key={`${preview}-${index}`}
								className="relative aspect-square overflow-hidden rounded-md border"
							>
								<img
									src={preview}
									alt={`Zdjęcie ${index + 1}`}
									className="size-full object-cover"
								/>
								<button
									type="button"
									onClick={() => removePhoto(index)}
									aria-label={`Usuń zdjęcie ${index + 1}`}
									className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-90 transition-opacity hover:opacity-100"
								>
									<IconX className="h-3 w-3" aria-hidden="true" />
								</button>
							</div>
						))}
					</div>
				)}
			</div>

			<Button
				type="submit"
				className={cn(
					"relative h-11 w-full overflow-hidden sm:h-9",
					isSubmitting && "bg-[#0c275f] text-white hover:bg-[#0c275f]/90",
				)}
				disabled={!title.trim() || isSubmitting}
			>
				{isSubmitting && <Loader loading size={4} color="#FFFFFF" className="relative mr-2" />}
				<span className="relative">{isSubmitting ? "Tworzenie..." : "Utwórz"}</span>
			</Button>
		</form>
	);
}
