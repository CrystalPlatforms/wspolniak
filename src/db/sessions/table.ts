// SPDX-License-Identifier: AGPL-3.0-or-later
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const sessions = pgTable(
	"sessions",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		deviceLabel: text("device_label").notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		lastActiveAt: timestamp("last_active_at").defaultNow().notNull(),
		/** Nagrobek po odwołaniu — bez niego zaadoptowane legacy ciasteczko utworzyłoby nową sesję. */
		revokedAt: timestamp("revoked_at"),
	},
	(t) => [index("sessions_user_id_idx").on(t.userId)],
);
