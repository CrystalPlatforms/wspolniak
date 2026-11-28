// SPDX-License-Identifier: AGPL-3.0-or-later
import { AppError } from "@/core/errors";
import { magicLinkPath } from "@/db/identity/magic-link";
import {
	findActiveUserById,
	listActiveMembers,
	regenerateMemberToken,
} from "@/db/identity/queries";
import { getShareCode } from "@/db/instance/queries";
import { shareLoginSchema, shareVerifySchema } from "@/db/instance/schema";
import { createHono } from "@/hono/factory";
import { forbidden, orNotFound, parseJson } from "@/hono/http";
import { createRateLimiter } from "@/hono/middleware/rate-limit";

// #166 + rewizja usera (2026-08-24): stały kod admina 1219 WRACA (decyzja
// właściciela instancji) — verify raportuje isAdmin, login regeneruje token
// admina. Osłoną przed brute-force pozostają wiadra rate-limitera 5/min/IP
// na verify i login (to one trzymają #29/#30 w ryzach przy krótszych kodach).
const ADMIN_SHARE_CODE = "1219";
const SHARE_RATE_LIMIT = { windowMs: 60_000, max: 5 } as const;
const verifyLimiter = createRateLimiter(SHARE_RATE_LIMIT);
const loginLimiter = createRateLimiter(SHARE_RATE_LIMIT);

const shareEndpoint = createHono();

/** Brak zapisanego kodu w instancji = każdy kod jest zły. */
async function matchesStoredCode(code: string | undefined): Promise<boolean> {
	const storedCode = await getShareCode();
	return Boolean(storedCode) && code === storedCode;
}

shareEndpoint.post("/verify", verifyLimiter, async (c) => {
	const { code } = await parseJson(c, shareVerifySchema);

	if (code === ADMIN_SHARE_CODE) {
		return c.json({ isAdmin: true });
	}

	if (!(await matchesStoredCode(code))) {
		throw new AppError("Invalid code", 401);
	}

	const members = await listActiveMembers();
	const memberList = members
		.filter((m) => m.role === "member")
		.map((m) => ({ id: m.id, name: m.name }));

	return c.json({ members: memberList, isAdmin: false });
});

shareEndpoint.post("/login", loginLimiter, async (c) => {
	const { code, memberId } = await parseJson(c, shareLoginSchema);

	if (code === ADMIN_SHARE_CODE) {
		const admin = await orNotFound(
			(await listActiveMembers()).find((m) => m.role === "admin"),
			"Admin not found",
		);
		const { plaintextToken } = await regenerateMemberToken(admin.id);
		return c.json({ redirectUrl: magicLinkPath(plaintextToken) });
	}

	if (!(await matchesStoredCode(code))) {
		throw new AppError("Invalid code", 401);
	}

	const user = await orNotFound(findActiveUserById(memberId ?? ""), "Member not found");

	if (user.role !== "member") {
		throw forbidden();
	}

	const { plaintextToken } = await regenerateMemberToken(user.id);
	return c.json({ redirectUrl: magicLinkPath(plaintextToken) });
});

export default shareEndpoint;
