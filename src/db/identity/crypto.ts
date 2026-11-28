// SPDX-License-Identifier: AGPL-3.0-or-later
/** SHA-256 w hex — tak przechowywane są tokeny magic linków (`users.token_hash`). */
export async function hashToken(plaintext: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(plaintext));
	return Array.from(new Uint8Array(digest))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export async function generateToken(): Promise<{ plaintext: string; hash: string }> {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);

	const binary = String.fromCharCode(...bytes);
	const plaintext = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

	return { plaintext, hash: await hashToken(plaintext) };
}
