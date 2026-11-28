// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";
import type { MemberOption } from "@/db/identity";

export const memberKeys = {
	all: ["members"] as const,
};

/** Członkowie instancji pod dropdown @mention; `query` filtruje po imieniu (contains). */
export async function fetchMembers(query?: string): Promise<MemberOption[]> {
	const search = query ? `?q=${encodeURIComponent(query)}` : "";
	const { data } = await api.get<{ data: MemberOption[] }>(`/api/app/users${search}`);
	return data;
}
