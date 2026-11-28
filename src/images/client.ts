// SPDX-License-Identifier: AGPL-3.0-or-later
interface ImageUrlConfig {
	accountHash: string;
	cfImageId: string;
	variant?: string;
}

export function getImageUrl(config: ImageUrlConfig): string {
	const { accountHash, cfImageId, variant = "public" } = config;
	return `https://imagedelivery.net/${accountHash}/${cfImageId}/${variant}`;
}
