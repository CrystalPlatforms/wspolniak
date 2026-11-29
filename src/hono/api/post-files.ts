// SPDX-License-Identifier: AGPL-3.0-or-later
import { AppError } from "@/core/errors";
import { isFileLike, uploadPostFile } from "@/core/post-files";
import { createAuthedApi } from "@/hono/factory";

const postFilesEndpoint = createAuthedApi();

/**
 * Upload załącznika posta (#243): multipart POST, DOKŁADNIE jeden plik na
 * żądanie, przepływający przez Workera do prywatnego bucketa POST_FILES
 * (bez presigned URLs — odrzucone w PRD #240). Klucz = UUID serwera; limity
 * 19 MB i blokada wideo pilnuje moduł storage. Plik ląduje w R2 od razu;
 * przyczepienie do posta następuje dopiero przy create/update (orphan uploady
 * tolerowane świadomie, YAGNI).
 */
postFilesEndpoint.post("/", async (c) => {
	const formData = await c.req.formData();
	const files = formData.getAll("file").filter(isFileLike);
	if (files.length === 0) {
		throw new AppError("Nie wybrano pliku", 400);
	}
	if (files.length > 1) {
		throw new AppError("Tylko jeden plik na żądanie", 400);
	}

	const file = files[0];
	const data = await uploadPostFile(c.env.POST_FILES, file);
	return c.json({ data }, 201);
});

export default postFilesEndpoint;
