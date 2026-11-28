// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError, api } from "@/api/client";
import type {
	AddAlbumItemsRequest,
	AddableAlbum,
	Album,
	AlbumItem,
	AlbumTile,
	CreateAlbumRequest,
	UpdateAlbumRequest,
} from "@/db/albums";

export const albumKeys = {
	all: ["albums"] as const,
	list: () => ["albums", "list"] as const,
	detail: (id: string) => ["albums", "detail", id] as const,
	addable: () => ["albums", "addable"] as const,
	newest: () => ["albums", "newest"] as const,
};

export const albumUrl = (id: string) => `/api/app/albums/${id}`;

/** Element albumu z API — wiersz `album_items` z datą zserializowaną do ISO. */
export type AlbumItemDto = Omit<AlbumItem, "createdAt"> & { createdAt: string };

export type AlbumDetailDto = Omit<Album, "createdAt"> & {
	createdAt: string;
	items: AlbumItemDto[];
};

export interface AlbumDetailResponse {
	data: AlbumDetailDto;
	meta: { imageAccountHash: string };
}

export interface AlbumsListResponse {
	data: AlbumTile[];
	meta: { imageAccountHash: string };
}

export interface AddableAlbumsResponse {
	data: AddableAlbum[];
}

export function fetchAlbums(): Promise<AlbumsListResponse> {
	return api.get<AlbumsListResponse>("/api/app/albums");
}

export function fetchAlbum(id: string): Promise<AlbumDetailResponse> {
	return api.get<AlbumDetailResponse>(albumUrl(id));
}

export function fetchAddableAlbums(): Promise<AddableAlbumsResponse> {
	return api.get<AddableAlbumsResponse>("/api/app/albums?addable=1");
}

/** Odpowiedź błędna z endpointu znaczy „brak danych" (null), nie błąd zapytania. */
export async function fetchNewestAlbumCreatedAt(): Promise<string | null> {
	try {
		const json = await api.get<{ data: { createdAt: string | null } }>("/api/app/albums/newest");
		return json.data.createdAt;
	} catch (error) {
		if (error instanceof ApiError) return null;
		throw error;
	}
}

export function createAlbum(
	input: CreateAlbumRequest,
): Promise<{ data: { id: string; title: string } }> {
	return api.post("/api/app/albums", input);
}

export function addAlbumItems(
	albumId: string,
	input: AddAlbumItemsRequest,
): Promise<{ data: { added: number } }> {
	return api.post(`${albumUrl(albumId)}/items`, input);
}

export function updateAlbum(
	albumId: string,
	input: UpdateAlbumRequest,
): Promise<{ data: { id: string; title: string } }> {
	return api.patch(albumUrl(albumId), input);
}

export function deleteAlbum(
	albumId: string,
): Promise<{ data: { id: string; deletedImageIds: string[] } }> {
	return api.delete(albumUrl(albumId));
}

export function removeAlbumItem(
	albumId: string,
	itemId: string,
): Promise<{ data: { id: string } }> {
	return api.delete(`${albumUrl(albumId)}/items/${itemId}`);
}

export function albumZipUrl(albumId: string): string {
	return `${albumUrl(albumId)}/photos.zip`;
}
