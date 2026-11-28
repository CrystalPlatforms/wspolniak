// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError, api } from "@/api/client";

const SETUP_URL = "/api/setup";

export interface SetupRequest {
	familyName: string;
	adminName: string;
}

export interface SetupResult {
	magicLink: string;
}

export class SetupAlreadyCompletedError extends Error {
	constructor() {
		super("Instancja już skonfigurowana");
		this.name = "SetupAlreadyCompletedError";
	}
}

/** 404 = instancja już skonfigurowana; każdy inny błąd serwera = nie udało się skonfigurować. */
export async function setupInstance(input: SetupRequest): Promise<SetupResult> {
	try {
		return await api.post<SetupResult>(SETUP_URL, input);
	} catch (error) {
		if (!(error instanceof ApiError)) throw error;
		if (error.status === 404) throw new SetupAlreadyCompletedError();
		throw new Error("Nie udało się skonfigurować instancji", { cause: error });
	}
}
