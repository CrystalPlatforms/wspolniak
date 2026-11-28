// SPDX-License-Identifier: AGPL-3.0-or-later
import { z } from "zod";
import { createUser, generateToken, magicLinkPath } from "@/db/identity";
import { completeSetup, isSetupCompleted } from "@/db/instance";
import { createHono, getOrigin } from "@/hono/factory";
import { parseJson } from "@/hono/http";

const setupBodySchema = z.object({
	familyName: z.string().min(1),
	adminName: z.string().min(1),
});

const setupRoute = createHono();

setupRoute.post("/", async (c) => {
	const completed = await isSetupCompleted();
	if (completed) {
		return c.body(null, 404);
	}

	const { familyName, adminName } = await parseJson(c, setupBodySchema);

	const { plaintext, hash } = await generateToken();
	await completeSetup(familyName);
	await createUser({ name: adminName, role: "admin", tokenHash: hash });

	const host = getOrigin(c);
	return c.json({ magicLink: `${host}${magicLinkPath(plaintext)}` });
});

export default setupRoute;
