// SPDX-License-Identifier: AGPL-3.0-or-later

export const MAGIC_LINK_PATH = "/app/u";

export function magicLinkPath(token: string): string {
	return `${MAGIC_LINK_PATH}/${token}`;
}
