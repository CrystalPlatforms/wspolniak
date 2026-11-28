// SPDX-License-Identifier: AGPL-3.0-or-later
export { generateToken, hashToken } from "./crypto";
export { MAGIC_LINK_PATH, magicLinkPath } from "./magic-link";
export type { User } from "./queries";
export { createUser, findUserByTokenHash, getActiveAdmin, resolveSessionUser } from "./queries";
export {
	type CreateMemberRequest,
	createMemberSchema,
	type UpdateMemberNameRequest,
	updateMemberNameSchema,
} from "./schema";
export {
	createSessionCookie,
	SESSION_COOKIE_NAME,
	sessionCookieOptions,
	verifySessionCookie,
} from "./session";
export { users } from "./table";
