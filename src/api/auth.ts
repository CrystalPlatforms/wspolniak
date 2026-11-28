// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";

/** Wylogowanie: kasuje httpOnly cookie sesyjne na serwerze. */
export async function logout(): Promise<void> {
	await api.post("/api/auth/logout");
}
