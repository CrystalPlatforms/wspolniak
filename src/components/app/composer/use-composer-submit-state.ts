// SPDX-License-Identifier: AGPL-3.0-or-later
import { useCallback, useState } from "react";
import type { VideoPublishProgress } from "@/components/app/composer/use-publish-post";
import type { ImageUploadProgress } from "@/images/upload";

/**
 * Stan wysyłki kompozytora wspólny dla publikacji i zapisu edycji: faza
 * (`isPending` do samej nawigacji), postępy zdjęć/wideo, wolne łącze i błąd.
 * `start` czyści stan po poprzedniej próbie, `fail` kończy próbę z błędem.
 */
export function useComposerSubmitState() {
	const [isPending, setIsPending] = useState(false);
	const [uploadProgress, setUploadProgress] = useState<VideoPublishProgress | null>(null);
	const [imageProgress, setImageProgress] = useState<ImageUploadProgress | null>(null);
	const [isSlowUpload, setIsSlowUpload] = useState(false);
	const [error, setError] = useState<Error | null>(null);

	const start = useCallback(() => {
		setError(null);
		setUploadProgress(null);
		setImageProgress(null);
		setIsSlowUpload(false);
		setIsPending(true);
	}, []);

	const fail = useCallback((e: unknown) => {
		setError(e instanceof Error ? e : new Error(String(e)));
		setUploadProgress(null);
		setImageProgress(null);
		setIsSlowUpload(false);
		setIsPending(false);
	}, []);

	return {
		isPending,
		uploadProgress,
		imageProgress,
		isSlowUpload,
		isError: error !== null,
		error,
		setUploadProgress,
		setImageProgress,
		setIsSlowUpload,
		start,
		fail,
	};
}
