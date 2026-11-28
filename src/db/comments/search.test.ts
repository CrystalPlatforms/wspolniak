// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Założenia kodowane przez te testy:
 * - searchComments(query, limit) → CommentMatch[]:
 *   { id, postId, body, authorName, createdAt } — tylko metadane, bez bajtów.
 * - Tokenizacja wspólna (@/db/search), bez intencji daty (to feature postów):
 *   trafienia w treści komentarza LUB nazwie autora.
 * - Kandydaci: nieusunięte komentarze nieusuniętych postów (deletedAt null),
 *   ILIKE po body LUB nazwie autora, bez LIMIT (pełne archiwum); ranking po
 *   trafieniach (remis → nowszy). Brak tokenów → pusty wynik.
 * - Świadomie NIE testowane: wykonanie SQL — getDb mockowane na granicy, warunki
 *   join/where sprawdzone jako tekst skompilowany PgDialect.
 */

vi.mock("@/db/setup", () => ({
	getDb: vi.fn(),
}));

import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { users } from "@/db/identity/table";
import { posts } from "@/db/posts/table";
import { getDb } from "@/db/setup";
import { searchComments } from "./search";

const mockGetDb = vi.mocked(getDb);

const dialect = new PgDialect();

function sqlText(fragment: SQL): string {
	return dialect.sqlToQuery(fragment).sql;
}

describe("searchComments", () => {
	const DAY = 86_400_000;
	const BASE = new Date("2026-09-01T12:00:00Z");

	/** Łańcuch select→from→innerJoin(×2)→where→rows (bez LIMIT — pełne archiwum). */
	function mockSearchRows(rows: unknown[]) {
		const mockOrderBy = vi.fn().mockResolvedValue(rows);
		const mockWhere = vi.fn().mockReturnValue({ orderBy: mockOrderBy });
		const mockInnerJoin = vi.fn();
		mockInnerJoin.mockReturnValue({ innerJoin: mockInnerJoin, where: mockWhere });
		const mockFrom = vi.fn().mockReturnValue({ innerJoin: mockInnerJoin });
		const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
		mockGetDb.mockReturnValue({ select: mockSelect } as never);
		return { mockInnerJoin, mockSelect, mockWhere };
	}

	function row(id: string, postId: string, body: string, authorName: string, createdAt: Date) {
		return { id, postId, body, authorName, createdAt };
	}

	it("rankuje po trafieniach w treści lub autorze (remis: nowszy wygrywa)", async () => {
		mockSearchRows([
			row("k1", "p1", "Piękny zachód słońca", "Mama", new Date(BASE.getTime() - DAY)),
			row("k2", "p2", "Zachód w górach", "Tata", BASE),
		]);
		const result = await searchComments("zachód słońca", 8);
		// k1 trafia 2× (zacho + słońc), k2 raz — kolejność: k1, k2.
		expect(result.map((comment) => comment.id)).toEqual(["k1", "k2"]);
	});

	it("zwraca metadane (id, postId, body, autor, data) bez nadmiaru", async () => {
		mockSearchRows([row("k1", "p1", "Piękny zachód", "Mama", BASE)]);
		const result = await searchComments("zachód", 8);
		expect(result).toEqual([
			{ id: "k1", postId: "p1", body: "Piękny zachód", authorName: "Mama", createdAt: BASE },
		]);
	});

	it("zapytanie bez tokenów → pusty wynik", async () => {
		mockSearchRows([]);
		const result = await searchComments("!!! ...", 8);
		expect(result).toEqual([]);
	});

	it("szuka tylko w komentarzach nieusuniętych postów — join posts i deletedAt is null", async () => {
		const { mockInnerJoin, mockSelect, mockWhere } = mockSearchRows([]);

		await searchComments("zachód", 8);

		// Jawnie wybrane kolumny komentarza + nazwa autora — join posta nie dokleja swoich.
		expect(Object.keys(mockSelect.mock.calls[0]?.[0] ?? {}).sort()).toEqual([
			"authorName",
			"body",
			"createdAt",
			"id",
			"postId",
		]);
		expect(mockInnerJoin.mock.calls.map((call) => call[0])).toEqual([users, posts]);
		expect(sqlText(mockInnerJoin.mock.calls[1]?.[1])).toBe('"comments"."post_id" = "posts"."id"');
		const whereSql = sqlText(mockWhere.mock.calls[0]?.[0]);
		expect(whereSql).toContain('"comments"."deleted_at" is null');
		expect(whereSql).toContain('"posts"."deleted_at" is null');
	});
});
