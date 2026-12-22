import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * Schema do banco (Drizzle). Fonte de verdade da modelagem; as migrações
 * SQL são geradas a partir daqui com `npm run db:generate` e versionadas em
 * `src/db/migrations/`.
 *
 * Convenções:
 * - Chaves primárias UUID geradas pelo banco.
 * - Instantes em `timestamptz` (armazenados em UTC).
 * - E-mail e username são únicos sem distinguir maiúsculas (índice sobre lower()).
 * - Estados e limites são garantidos por CHECK, não apenas pela aplicação.
 * - CPF nunca é armazenado em claro: apenas HMAC (para unicidade) e cifrado (para uso).
 */

export const accountStatus = pgEnum("account_status", ["active", "pending_deletion"]);
export const accountRole = pgEnum("account_role", ["client", "trainer"]);
export const verificationPurpose = pgEnum("verification_purpose", [
  "email",
  "password_reset",
  "email_change",
]);

export const users = pgTable(
  "users",
  {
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
  },
  (t) => [
    uniqueIndex("users_email_lower_unique").on(sql`lower(${t.email})`),
    uniqueIndex("users_username_lower_unique").on(sql`lower(${t.username})`),
    uniqueIndex("users_cpf_hash_unique").on(t.cpfHash),
    check("users_email_normalized", sql`${t.email} = lower(${t.email})`),
    check("users_username_format", sql`${t.username} ~ '^[a-z0-9_.]{3,30}$'`),
    check(
      "users_deletion_consistency",
      sql`(${t.status} = 'active') OR (${t.deletionRequestedAt} IS NOT NULL)`,
    ),
  ],
);

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: accountRole("role").notNull(),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
    grantedBy: uuid("granted_by").references(() => users.id),
  },
  (t) => [primaryKey({ name: "user_roles_pkey", columns: [t.userId, t.role] })],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    userAgent: varchar("user_agent", { length: 500 }),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_unique").on(t.tokenHash),
    index("sessions_user_idx").on(t.userId),
  ],
);

export const verificationCodes = pgTable(
  "verification_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: verificationPurpose("purpose").notNull(),
    /** E-mail para onde o código foi enviado (novo e-mail, na troca de e-mail). */
    targetEmail: varchar("target_email", { length: 254 }).notNull(),
    /** HMAC do código de seis dígitos. O código em claro nunca é armazenado. */
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }).notNull().defaultNow(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("verification_codes_lookup_idx").on(t.userId, t.purpose, t.createdAt),
    check("verification_codes_attempts_range", sql`${t.attempts} >= 0`),
    check("verification_codes_target_normalized", sql`${t.targetEmail} = lower(${t.targetEmail})`),
  ],
);

/**
 * Contagem de falhas de login por identificador (ADR-0013). A chave é um HMAC
 * do identificador normalizado, para não guardar e-mail ou usuário em claro.
 */
export const loginThrottles = pgTable(
  "login_throttles",
  {
    keyHash: varchar("key_hash", { length: 64 }).primaryKey(),
    failures: integer("failures").notNull().default(0),
    windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
  },
  (t) => [check("login_throttles_failures_range", sql`${t.failures} >= 0`)],
);

/**
 * Caixa de entrada simulada (ADR-0014). Guarda os e-mails que a aplicação
 * "enviou" no modo demo, para exibi-los na própria interface. Só é preenchida
 * quando MAIL_TRANSPORT=demo, nunca em produção.
 */
export const demoMailbox = pgTable(
  "demo_mailbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipient: varchar("recipient", { length: 254 }).notNull(),
    subject: varchar("subject", { length: 200 }).notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("demo_mailbox_recipient_idx").on(t.recipient, t.createdAt)],
);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  notificationsEnabled: boolean("notifications_enabled").notNull().default(true),
  accessibility: jsonb("accessibility").notNull().default({}),
});

export const relationshipStatus = pgEnum("relationship_status", ["active", "ended"]);
export const relationshipEndedBy = pgEnum("relationship_ended_by", ["trainer", "student"]);

/**
 * Personal habilitado (REQUISITOS §3). A função de personal não é escolhida no
 * cadastro: uma linha aqui é criada pelo procedimento operacional de ativação
 * (`npm run ops:ativar-personal`). `activatedBy` registra o operador.
 */
export const trainers = pgTable("trainers", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  activatedAt: timestamp("activated_at", { withTimezone: true }).notNull().defaultNow(),
  activatedBy: varchar("activated_by", { length: 60 }).notNull(),
});

/**
 * Vínculo personal-aluno (REQUISITOS §6). Cada vez que um aluno se conecta a um
 * personal cria-se uma nova linha, então o histórico de vínculos fica separado.
 * Só pode haver um vínculo ativo por par (índice parcial).
 */
export const relationships = pgTable(
  "relationships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: relationshipStatus("status").notNull().default("active"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    endedBy: relationshipEndedBy("ended_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("relationships_active_pair_unique")
      .on(t.trainerId, t.studentId)
      .where(sql`${t.status} = 'active'`),
    index("relationships_student_status_idx").on(t.studentId, t.status),
    index("relationships_trainer_status_idx").on(t.trainerId, t.status),
    check("relationships_not_self", sql`${t.trainerId} <> ${t.studentId}`),
    check(
      "relationships_end_consistency",
      sql`(${t.status} = 'active' AND ${t.endedAt} IS NULL AND ${t.endedBy} IS NULL)
        OR (${t.status} = 'ended' AND ${t.endedAt} IS NOT NULL AND ${t.endedBy} IS NOT NULL)`,
    ),
  ],
);

/**
 * Código de conexão gerado pelo personal (REQUISITOS §6.1): expira em 24 horas
 * e é de uso único. Guarda-se só o HMAC do código.
 */
export const connectionCodes = pgTable(
  "connection_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    consumedByStudentId: uuid("consumed_by_student_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("connection_codes_hash_unique").on(t.codeHash),
    index("connection_codes_trainer_idx").on(t.trainerId, t.createdAt),
    check(
      "connection_codes_consumption_consistency",
      sql`(${t.consumedAt} IS NULL) = (${t.consumedByStudentId} IS NULL)`,
    ),
  ],
);

/**
 * Bloqueio de aluno pelo personal (REQUISITOS §7). Cada bloqueio é uma linha;
 * desbloquear preenche `unblockedAt`, para preservar o histórico.
 */
export const blocks = pgTable(
  "blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedAt: timestamp("blocked_at", { withTimezone: true }).notNull().defaultNow(),
    unblockedAt: timestamp("unblocked_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("blocks_active_pair_unique")
      .on(t.trainerId, t.studentId)
      .where(sql`${t.unblockedAt} IS NULL`),
    check("blocks_not_self", sql`${t.trainerId} <> ${t.studentId}`),
  ],
);
