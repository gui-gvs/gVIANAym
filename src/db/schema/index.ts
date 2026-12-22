import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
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

export const exerciseScope = pgEnum("exercise_scope", ["central", "private"]);
export const muscleGroup = pgEnum("muscle_group", [
  "chest",
  "back",
  "legs",
  "shoulders",
  "biceps",
  "triceps",
  "core",
  "glutes",
  "cardio",
  "mobility",
]);

/**
 * Exercício (REQUISITOS §8). A biblioteca central não tem dono (`ownerTrainerId`
 * nulo) e é mantida pelo procedimento operacional. Exercícios particulares
 * pertencem a um personal. Mídia é guardada como URL https (decisão provisória,
 * ADR-0016). "Excluir" arquiva: treinos já criados preservam a referência.
 */
export const exercises = pgTable(
  "exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scope: exerciseScope("scope").notNull(),
    ownerTrainerId: uuid("owner_trainer_id").references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    muscleGroup: muscleGroup("muscle_group").notNull(),
    defaultSets: integer("default_sets"),
    defaultReps: varchar("default_reps", { length: 20 }),
    defaultRestSeconds: integer("default_rest_seconds"),
    defaultLoadKg: numeric("default_load_kg", { precision: 6, scale: 2 }),
    imageUrl: varchar("image_url", { length: 500 }),
    videoUrl: varchar("video_url", { length: 500 }),
    /** Conteúdo de demonstração é marcado para não se misturar com conteúdo real (AGENTS §9). */
    isDemo: boolean("is_demo").notNull().default(false),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("exercises_owner_idx").on(t.ownerTrainerId, t.archivedAt),
    index("exercises_scope_group_idx").on(t.scope, t.muscleGroup),
    check(
      "exercises_scope_owner_consistency",
      sql`(${t.scope} = 'central' AND ${t.ownerTrainerId} IS NULL)
        OR (${t.scope} = 'private' AND ${t.ownerTrainerId} IS NOT NULL)`,
    ),
    check(
      "exercises_default_sets_range",
      sql`${t.defaultSets} IS NULL OR ${t.defaultSets} BETWEEN 1 AND 20`,
    ),
    check(
      "exercises_rest_range",
      sql`${t.defaultRestSeconds} IS NULL OR ${t.defaultRestSeconds} BETWEEN 0 AND 600`,
    ),
    check(
      "exercises_media_https",
      sql`(${t.imageUrl} IS NULL OR ${t.imageUrl} LIKE 'https://%')
        AND (${t.videoUrl} IS NULL OR ${t.videoUrl} LIKE 'https://%')`,
    ),
  ],
);

/** Autorização do dono de um exercício particular para outro personal usá-lo (REQUISITOS §8.2). */
export const exerciseAuthorizations = pgTable(
  "exercise_authorizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    granteeTrainerId: uuid("grantee_trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("exercise_authorizations_active_unique")
      .on(t.exerciseId, t.granteeTrainerId)
      .where(sql`${t.revokedAt} IS NULL`),
  ],
);

/** Estado do modelo do treino. Arquivado não recebe novas atribuições nem edições. */
export const workoutStatus = pgEnum("workout_status", ["active", "archived"]);
/** Programação escolhida pelo personal (REQUISITOS §10). */
export const scheduleKind = pgEnum("schedule_kind", ["fixed_period", "flexible_start"]);
/** Estado da atribuição (REQUISITOS §10.1). As transições são tratadas na Etapa 5. */
export const workoutAssignmentStatus = pgEnum("workout_assignment_status", [
  "scheduled",
  "in_progress",
  "completed",
  "not_done",
]);

/** Modelo editável do treino, criado e mantido pelo personal autor. */
export const workouts = pgTable(
  "workouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    status: workoutStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workouts_trainer_status_idx").on(t.trainerId, t.status)],
);

/** Exercícios do modelo do treino, em ordem. */
export const workoutItems = pgTable(
  "workout_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workoutId: uuid("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "restrict" }),
    sets: integer("sets").notNull(),
    reps: varchar("reps", { length: 20 }),
    restSeconds: integer("rest_seconds").notNull(),
    loadKg: numeric("load_kg", { precision: 6, scale: 2 }),
    notes: text("notes"),
  },
  (t) => [
    uniqueIndex("workout_items_position_unique").on(t.workoutId, t.position),
    check("workout_items_position_positive", sql`${t.position} >= 1`),
    check("workout_items_sets_range", sql`${t.sets} BETWEEN 1 AND 20`),
    check("workout_items_rest_range", sql`${t.restSeconds} BETWEEN 0 AND 600`),
  ],
);

/**
 * Atribuição de um treino a um aluno (REQUISITOS §9, §10). Cada atribuição tem
 * identificador próprio e cópia imutável dos exercícios (`workout_assignment_items`),
 * feita no momento da atribuição. Editar o modelo não altera atribuições existentes.
 */
export const workoutAssignments = pgTable(
  "workout_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workoutId: uuid("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "restrict" }),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Nome do treino no momento da atribuição (snapshot). */
    workoutName: varchar("workout_name", { length: 120 }).notNull(),
    scheduleKind: scheduleKind("schedule_kind").notNull(),
    /** Período fixo, ou janela de 7 dias para início flexível (REQUISITOS §10). */
    periodStart: date("period_start").notNull(),
    periodEnd: date("period_end").notNull(),
    /** Início escolhido pelo aluno dentro da janela (somente início flexível). */
    chosenStartDate: date("chosen_start_date"),
    status: workoutAssignmentStatus("status").notNull().default("scheduled"),
    /** Lote de origem (grupo ou aula), quando a atribuição veio de uma ação em conjunto. */
    batchId: uuid("batch_id").references(() => assignmentBatches.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("workout_assignments_student_idx").on(t.studentId, t.status),
    index("workout_assignments_trainer_idx").on(t.trainerId),
    check("workout_assignments_period_order", sql`${t.periodEnd} >= ${t.periodStart}`),
    check(
      "workout_assignments_flexible_window",
      sql`${t.scheduleKind} = 'fixed_period' OR ${t.periodEnd} - ${t.periodStart} <= 6`,
    ),
    check(
      "workout_assignments_chosen_start_only_flexible",
      sql`${t.chosenStartDate} IS NULL OR ${t.scheduleKind} = 'flexible_start'`,
    ),
  ],
);

/** Cópia imutável dos exercícios, como estavam no momento da atribuição. */
export const workoutAssignmentItems = pgTable(
  "workout_assignment_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => workoutAssignments.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    exerciseId: uuid("exercise_id").references(() => exercises.id, { onDelete: "set null" }),
    exerciseName: varchar("exercise_name", { length: 120 }).notNull(),
    muscleGroup: muscleGroup("muscle_group").notNull(),
    sets: integer("sets").notNull(),
    reps: varchar("reps", { length: 20 }),
    restSeconds: integer("rest_seconds").notNull(),
    loadKg: numeric("load_kg", { precision: 6, scale: 2 }),
    notes: text("notes"),
  },
  (t) => [
    uniqueIndex("workout_assignment_items_position_unique").on(t.assignmentId, t.position),
    check("workout_assignment_items_sets_range", sql`${t.sets} BETWEEN 1 AND 20`),
    check("workout_assignment_items_rest_range", sql`${t.restSeconds} BETWEEN 0 AND 600`),
  ],
);

/** Estado interno da execução (REQUISITOS §11). O aluno pausa e retoma; o cronômetro é do servidor. */
export const workoutExecutionStatus = pgEnum("workout_execution_status", [
  "running",
  "paused",
  "finished",
]);

/** Uma execução por atribuição: registro do que o aluno fez, preservado depois da conclusão. */
export const workoutExecutions = pgTable(
  "workout_executions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .unique()
      .references(() => workoutAssignments.id, { onDelete: "cascade" }),
    status: workoutExecutionStatus("status").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    /** Instante em que a pausa atual começou (nulo quando não está pausado). */
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    /** Soma das pausas já encerradas, em milissegundos. */
    pausedMs: integer("paused_ms").notNull().default(0),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    /** Tempo efetivo de treino, sem as pausas (preenchido ao finalizar). */
    durationSeconds: integer("duration_seconds"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("workout_executions_paused_ms_nonneg", sql`${t.pausedMs} >= 0`),
    check(
      "workout_executions_finish_consistency",
      sql`(${t.status} = 'finished') = (${t.finishedAt} IS NOT NULL)`,
    ),
    check(
      "workout_executions_pause_consistency",
      sql`(${t.status} = 'paused') = (${t.pausedAt} IS NOT NULL)`,
    ),
  ],
);

/** Carga registrada pelo aluno: geral do exercício (setNumber 0) ou por série. */
export const workoutExecutionLoads = pgTable(
  "workout_execution_loads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    executionId: uuid("execution_id")
      .notNull()
      .references(() => workoutExecutions.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => workoutAssignmentItems.id, { onDelete: "cascade" }),
    setNumber: integer("set_number").notNull(),
    loadKg: numeric("load_kg", { precision: 6, scale: 2 }).notNull(),
    /** Série marcada como concluída pelo aluno (setNumber > 0). */
    completed: boolean("completed").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("workout_execution_loads_unique").on(t.executionId, t.itemId, t.setNumber),
    check("workout_execution_loads_set_range", sql`${t.setNumber} BETWEEN 0 AND 20`),
    check("workout_execution_loads_load_nonneg", sql`${t.loadKg} >= 0`),
  ],
);

/** Grupo criado pelo personal (REQUISITOS §12.1). Só o autor vê e gerencia. */
export const groups = pgTable(
  "groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("groups_trainer_idx").on(t.trainerId, t.archivedAt)],
);

export const leftBy = pgEnum("group_left_by", ["trainer", "student"]);

/** Participação de um aluno no grupo. Sair ou ser removido preenche `left_at`, sem apagar o histórico. */
export const groupMembers = pgTable(
  "group_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    leftAt: timestamp("left_at", { withTimezone: true }),
    leftBy: leftBy("left_by"),
    /** Preferência de notificação de comunicados. Não oculta o comunicado na área do grupo (REQUISITOS §12.3). */
    notifyAnnouncements: boolean("notify_announcements").notNull().default(true),
  },
  (t) => [
    uniqueIndex("group_members_active_unique")
      .on(t.groupId, t.studentId)
      .where(sql`${t.leftAt} IS NULL`),
    index("group_members_student_idx").on(t.studentId, t.leftAt),
    check("group_members_left_consistency", sql`(${t.leftAt} IS NULL) = (${t.leftBy} IS NULL)`),
  ],
);

/** Comunicado do personal para todos os membros ativos do grupo (REQUISITOS §12.3). */
export const groupAnnouncements = pgTable(
  "group_announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("group_announcements_group_idx").on(t.groupId, t.createdAt),
    check("group_announcements_body_length", sql`char_length(${t.body}) BETWEEN 1 AND 2000`),
  ],
);

export const batchKind = pgEnum("assignment_batch_kind", ["group", "class"]);

/**
 * Lote de atribuições criado de uma vez: para um grupo ou uma aula compartilhada.
 * Cada aluno continua com a sua atribuição individual (REQUISITOS §12.2).
 */
export const assignmentBatches = pgTable(
  "assignment_batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: batchKind("kind").notNull(),
    title: varchar("title", { length: 120 }).notNull(),
    groupId: uuid("group_id").references(() => groups.id, { onDelete: "set null" }),
    workoutId: uuid("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "assignment_batches_group_consistency",
      sql`(${t.kind} = 'group') = (${t.groupId} IS NOT NULL)`,
    ),
  ],
);

/**
 * Metas (REQUISITOS §13). `personal` é criada pelo próprio aluno e só fica
 * visível ao personal quando `sharedWithTrainers` for verdadeiro. `trainer` é
 * criada pelo personal para um aluno com vínculo ativo.
 */
export const goalKind = pgEnum("goal_kind", ["personal", "trainer"]);
export const goalStatus = pgEnum("goal_status", ["in_progress", "achieved", "cancelled"]);
export const goalResponsible = pgEnum("goal_responsible", ["student", "trainer"]);

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: goalKind("kind").notNull(),
    trainerId: uuid("trainer_id").references(() => users.id, { onDelete: "cascade" }),
    responsible: goalResponsible("responsible").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    startDate: date("start_date", { mode: "string" }).notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    progress: integer("progress").notNull().default(0),
    status: goalStatus("status").notNull().default("in_progress"),
    sharedWithTrainers: boolean("shared_with_trainers").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("goals_student_idx").on(t.studentId, t.kind),
    index("goals_trainer_idx").on(t.trainerId, t.studentId),
    check("goals_name_not_blank", sql`length(btrim(${t.name})) > 0`),
    check("goals_period_order", sql`${t.dueDate} >= ${t.startDate}`),
    check("goals_progress_range", sql`${t.progress} BETWEEN 0 AND 100`),
    check("goals_achieved_is_complete", sql`${t.status} <> 'achieved' OR ${t.progress} = 100`),
    check("goals_kind_consistency", sql`(${t.kind} = 'trainer') = (${t.trainerId} IS NOT NULL)`),
    check(
      "goals_personal_is_student_owned",
      sql`${t.kind} = 'trainer' OR (${t.responsible} = 'student' AND ${t.createdById} = ${t.studentId})`,
    ),
    check(
      "goals_share_only_personal",
      sql`${t.kind} = 'personal' OR ${t.sharedWithTrainers} = false`,
    ),
  ],
);

/**
 * Registro de medidas e peso do aluno (REQUISITOS §14). Cada registro é
 * independente; o aluno pode registrar quando quiser, sem limite por dia.
 */
export const measurements = pgTable(
  "measurements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    recordedOn: date("recorded_on", { mode: "string" }).notNull(),
    weightKg: numeric("weight_kg", { precision: 5, scale: 2 }),
    heightCm: numeric("height_cm", { precision: 5, scale: 1 }),
    chestCm: numeric("chest_cm", { precision: 5, scale: 1 }),
    waistCm: numeric("waist_cm", { precision: 5, scale: 1 }),
    hipCm: numeric("hip_cm", { precision: 5, scale: 1 }),
    armCm: numeric("arm_cm", { precision: 5, scale: 1 }),
    thighCm: numeric("thigh_cm", { precision: 5, scale: 1 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("measurements_student_date_idx").on(t.studentId, t.recordedOn),
    check(
      "measurements_has_value",
      sql`COALESCE(${t.weightKg}, ${t.heightCm}, ${t.chestCm}, ${t.waistCm}, ${t.hipCm}, ${t.armCm}, ${t.thighCm}) IS NOT NULL`,
    ),
    check(
      "measurements_weight_range",
      sql`${t.weightKg} IS NULL OR ${t.weightKg} BETWEEN 20 AND 400`,
    ),
    check(
      "measurements_height_range",
      sql`${t.heightCm} IS NULL OR ${t.heightCm} BETWEEN 50 AND 260`,
    ),
    check("measurements_chest_range", sql`${t.chestCm} IS NULL OR ${t.chestCm} BETWEEN 10 AND 300`),
    check("measurements_waist_range", sql`${t.waistCm} IS NULL OR ${t.waistCm} BETWEEN 10 AND 300`),
    check("measurements_hip_range", sql`${t.hipCm} IS NULL OR ${t.hipCm} BETWEEN 10 AND 300`),
    check("measurements_arm_range", sql`${t.armCm} IS NULL OR ${t.armCm} BETWEEN 10 AND 300`),
    check("measurements_thigh_range", sql`${t.thighCm} IS NULL OR ${t.thighCm} BETWEEN 10 AND 300`),
  ],
);

/**
 * Mensagens de texto entre personal e aluno (REQUISITOS §15.1). Cada linha
 * pertence a um par personal-aluno, que pode ter tido vários vínculos ao longo
 * do tempo. O histórico é preservado: encerrar o vínculo só impede novas
 * mensagens (ADR-0021).
 */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("messages_thread_idx").on(t.trainerId, t.studentId, t.createdAt),
    check("messages_body_not_blank", sql`length(btrim(${t.body})) > 0`),
    check("messages_body_size", sql`length(${t.body}) <= 2000`),
    check(
      "messages_sender_in_thread",
      sql`${t.senderId} = ${t.trainerId} OR ${t.senderId} = ${t.studentId}`,
    ),
  ],
);

export const noteKind = pgEnum("note_kind", ["observation", "notice"]);
export const noteVisibility = pgEnum("note_visibility", ["private", "student"]);

/**
 * Observações e avisos do personal para o aluno (REQUISITOS §15.2). A
 * visibilidade é escolhida pelo autor em cada anotação: `private` fica só com
 * o personal; `student` também aparece para o aluno. Remoção é lógica (`archivedAt`).
 */
export const notes = pgTable(
  "notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: noteKind("kind").notNull(),
    visibility: noteVisibility("visibility").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    index("notes_student_idx").on(t.studentId, t.trainerId, t.createdAt),
    check("notes_body_not_blank", sql`length(btrim(${t.body})) > 0`),
    check("notes_body_size", sql`length(${t.body}) <= 2000`),
  ],
);

/**
 * Avaliação pública de personal pelo aluno (REQUISITOS §16). Cada par
 * aluno-personal tem no máximo uma avaliação, que pode ser editada, mas não
 * duplicada. A remoção pelo aluno é lógica (`removedAt`) e mantém o par ocupado.
 * O personal responde uma vez por avaliação (ADR-0022).
 */
export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trainerId: uuid("trainer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull(),
    replyBody: text("reply_body"),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    removedAt: timestamp("removed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("reviews_one_per_pair_unique").on(t.trainerId, t.studentId),
    index("reviews_trainer_idx").on(t.trainerId, t.removedAt),
    check("reviews_rating_range", sql`${t.rating} BETWEEN 1 AND 5`),
    check("reviews_comment_not_blank", sql`length(btrim(${t.comment})) > 0`),
    check("reviews_comment_size", sql`length(${t.comment}) <= 1000`),
    check("reviews_reply_size", sql`${t.replyBody} IS NULL OR length(${t.replyBody}) <= 1000`),
    check("reviews_reply_consistency", sql`(${t.replyBody} IS NULL) = (${t.repliedAt} IS NULL)`),
    check("reviews_not_self", sql`${t.trainerId} <> ${t.studentId}`),
  ],
);

/**
 * Trilha de auditoria de ações sensíveis (ARQUITETURA §5, AGENTS §7). Guarda
 * quem fez o quê e sobre qual registro, sem dados pessoais: `metadata` contém
 * só identificadores e códigos de ação. Não é apagada pela aplicação.
 */
export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 60 }).notNull(),
    targetType: varchar("target_type", { length: 40 }).notNull(),
    targetId: varchar("target_id", { length: 64 }),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_events_actor_idx").on(t.actorId, t.createdAt),
    index("audit_events_action_idx").on(t.action, t.createdAt),
    check("audit_events_action_not_blank", sql`length(btrim(${t.action})) > 0`),
  ],
);
