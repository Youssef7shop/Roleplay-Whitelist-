import { pgTable, text, timestamp, integer, boolean, jsonb, uuid } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  googleId: text("google_id").unique().notNull(),
  email: text("email").notNull(),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  role: text("role").default("player").notNull(), // 'player' or 'admin'
});

export const whitelistRequests = pgTable("whitelist_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  ign: text("ign").notNull(),
  ingameAge: integer("ingame_age").notNull(),
  realAge: integer("real_age"),
  role: text("role").notNull(),
  backstory: text("backstory").notNull(),
  reason: text("reason").notNull(),
  roleplayScenario: text("roleplay_scenario").notNull(),
  roleSpecificAnswers: jsonb("role_specific_answers").notNull(),
  rulesAccepted: boolean("rules_accepted").notNull(),
  status: text("status").default("pending").notNull(), // 'pending' | 'accepted' | 'rejected'
  rejectionReason: text("rejection_reason"),
  whitelistId: text("whitelist_id"),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
});
