// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError, api, apiErrorMessage } from "@/api/client";
import type { User } from "@/db/identity";
import type {
	MaintenanceConfig,
	MaintenanceUpdate,
	YoutubeConnection,
} from "@/db/instance/queries";

export const adminKeys = {
	members: ["admin", "members"] as const,
	shareCode: ["admin", "share-code"] as const,
	maintenance: ["admin", "maintenance"] as const,
	youtubeConnection: ["admin", "youtube-connection"] as const,
};

const MEMBERS_URL = "/api/admin/members";
const SHARE_CODE_URL = "/api/admin/share-code";
const MAINTENANCE_URL = "/api/admin/maintenance";
const YOUTUBE_CONNECTION_URL = "/api/video/connection";
const memberUrl = (id: string) => `${MEMBERS_URL}/${id}`;

/** Członek rodziny z `GET /api/admin/members` (wiersz panelu admina). */
export type Member = Pick<User, "id" | "name" | "role"> & { createdAt: string };

/** Odpowiedź `POST /api/admin/members`: nowy członek i jego pierwszy link logowania. */
export interface CreatedMember {
	user: Pick<Member, "id" | "name" | "role">;
	magicLink: string;
}

export type YoutubeConnectionStatus = Pick<YoutubeConnection, "connected" | "channelTitle">;

export async function fetchMembers(): Promise<Member[]> {
	const json = await api.get<{ data: Member[] }>(MEMBERS_URL);
	return json.data;
}

export async function createMember(name: string): Promise<CreatedMember> {
	const json = await api.post<{ data: CreatedMember }>(MEMBERS_URL, { name });
	return json.data;
}

export async function deleteMember(id: string): Promise<void> {
	await api.delete(memberUrl(id));
}

/** Dialog członka pokazuje `error.message`, więc błąd serwera tłumaczymy tu. */
export async function regenerateMemberLink(id: string): Promise<string> {
	try {
		const json = await api.post<{ data: { magicLink: string } }>(`${memberUrl(id)}/regenerate`);
		return json.data.magicLink;
	} catch (error) {
		throw new Error(
			apiErrorMessage(error, {
				forbidden: "Brak uprawnień",
				fallback: "Nie udało się wygenerować nowego linku",
			}),
			{ cause: error },
		);
	}
}

export async function renameMember(id: string, name: string): Promise<void> {
	await api.patch(memberUrl(id), { name });
}

export async function fetchShareCode(): Promise<string | null> {
	const json = await api.get<{ data: { code: string | null } }>(SHARE_CODE_URL);
	return json.data.code;
}

export async function saveShareCode(code: string): Promise<void> {
	try {
		await api.put(SHARE_CODE_URL, { code });
	} catch (error) {
		const message = error instanceof ApiError ? error.message : "Nie udało się zapisać kodu";
		throw new Error(message, { cause: error });
	}
}

export async function fetchMaintenanceConfig(): Promise<MaintenanceConfig> {
	const json = await api.get<{ data: MaintenanceConfig }>(MAINTENANCE_URL);
	return json.data;
}

export async function updateMaintenance(input: MaintenanceUpdate): Promise<MaintenanceConfig> {
	const json = await api.put<{ data: MaintenanceConfig }>(MAINTENANCE_URL, input);
	return json.data;
}

export async function fetchYoutubeConnection(): Promise<YoutubeConnectionStatus> {
	const json = await api.get<{ data: YoutubeConnectionStatus }>(YOUTUBE_CONNECTION_URL);
	return json.data;
}

export async function disconnectYoutube(): Promise<void> {
	await api.delete(YOUTUBE_CONNECTION_URL);
}
