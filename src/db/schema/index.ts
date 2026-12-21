import {
  boolean,
  date,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const accountStatus = pgEnum("account_status", ["active", "pending_deletion"]);
export const accountRole = pgEnum("account_role", ["client", "trainer"]);
export const verificationPurpose = pgEnum("verification_purpose", ["email", "password_reset", "email_change"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  cpfHash: varchar("cpf_hash", { length: 64 }).notNull(),
  cpfEncrypted: text("cpf_encrypted").notNull(),
  fullName: varchar("full_name", { length: 160 }).notNull(),
  birthDate: date("birth_date", { mode: "string" }).notNull(),
  email: varchar("email", { length: 254 }).notNull(),
  username: varchar("username", { length: 30 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  status: accountStatus("status").notNull().default("active"),
  deletionRequestedAt: timestamp("deletion_requested_at", { withTimezone: true }),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("users_email_unique").on(t.email),
  uniqueIndex("users_username_lower_unique").on(t.username),
  uniqueIndex("users_cpf_hash_unique").on(t.cpfHash),
]);

export const userRoles = pgTable("user_roles", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: accountRole("role").notNull(),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  grantedBy: uuid("granted_by").references(() => users.id),
}, (t) => [uniqueIndex("user_roles_pk").on(t.userId, t.role)]);

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  userAgent: varchar("user_agent", { length: 500 }),
}, (t) => [uniqueIndex("sessions_token_hash_unique").on(t.tokenHash), index("sessions_user_idx").on(t.userId)]);

export const verificationCodes = pgTable("verification_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  purpose: verificationPurpose("purpose").notNull(),
  targetEmail: varchar("target_email", { length: 254 }).notNull(),
  codeHash: varchar("code_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  attempts: varchar("attempts", { length: 1 }).notNull().default("0"),
  lastSentAt: timestamp("last_sent_at", { withTimezone: true }).notNull().defaultNow(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("verification_codes_lookup_idx").on(t.userId, t.purpose, t.createdAt)]);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  notificationsEnabled: boolean("notifications_enabled").notNull().default(true),
  accessibility: text("accessibility").notNull().default("{}"),
});
