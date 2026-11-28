// SPDX-License-Identifier: AGPL-3.0-or-later
import { sha256Hex } from "@/lib/crypto";
import { bytesToBase64Url } from "@/lib/encoding";

/** Token magic linka: 32 losowe bajty jako base64url; w bazie leży tylko jego odcisk SHA-256 (`users.token_hash`). */
export async function generateToken(): Promise<{ plaintext: string; hash: string }> {
	const plaintext = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));

	return { plaintext, hash: await sha256Hex(plaintext) };
}
