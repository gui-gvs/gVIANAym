import { eq, or, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { profiles, userRoles, users } from "@/db/schema";

/**
 * Único ponto de acesso às tabelas de usuário, perfil e papéis (ARQUITETURA §4.2).
 * Consultas por e-mail e username comparam em minúsculas, como os índices do banco.
 */

export type UserRecord = typeof users.$inferSelect;
export type ProfileRecord = typeof profiles.$inferSelect;

export async function findUserById(db: DbOrTx, id: string): Promise<UserRecord | undefined> {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return row;
}

export async function findUserByEmail(db: DbOrTx, email: string): Promise<UserRecord | undefined> {
  const [row] = await db
    .select()
    .from(users)
    .where(eq(sql`lower(${users.email})`, email.toLowerCase()))
    .limit(1);
  return row;
}

/** Procura por e-mail ou username, sem distinguir maiúsculas. */
export async function findUserByIdentifier(
  db: DbOrTx,
  identifier: string,
): Promise<UserRecord | undefined> {
  const value = identifier.toLowerCase();
  const [row] = await db
    .select()
    .from(users)
    .where(or(eq(sql`lower(${users.email})`, value), eq(sql`lower(${users.username})`, value)))
    .limit(1);
  return row;
}

export async function findUserByUsername(
  db: DbOrTx,
  username: string,
): Promise<UserRecord | undefined> {
  const [row] = await db
    .select()
    .from(users)
    .where(eq(sql`lower(${users.username})`, username.toLowerCase()))
    .limit(1);
  return row;
}

export async function findUserByCpfHash(
  db: DbOrTx,
  cpfHash: string,
): Promise<UserRecord | undefined> {
  const [row] = await db.select().from(users).where(eq(users.cpfHash, cpfHash)).limit(1);
  return row;
}

export interface NewUser {
  cpfHash: string;
  cpfEncrypted: string;
  fullName: string;
  birthDate: string;
  email: string;
  username: string;
  passwordHash: string;
}

/** Cria a conta, o perfil padrão e o papel de cliente. Papel de personal nunca é concedido aqui. */
export async function insertUserWithDefaults(tx: DbOrTx, values: NewUser): Promise<string> {
  const [created] = await tx.insert(users).values(values).returning({ id: users.id });

  if (!created) {
    throw new Error("Inserção de usuário não retornou identificador.");
  }

  await tx.insert(profiles).values({ userId: created.id });
  await tx.insert(userRoles).values({ userId: created.id, role: "client" });

  return created.id;
}

export async function updateUser(
  db: DbOrTx,
  userId: string,
  patch: Partial<Omit<NewUser, "cpfHash" | "cpfEncrypted" | "birthDate">> & {
    emailVerifiedAt?: Date | null;
    status?: "active" | "pending_deletion";
    deletionRequestedAt?: Date | null;
  },
  now: Date,
): Promise<void> {
  await db
    .update(users)
    .set({ ...patch, updatedAt: now })
    .where(eq(users.id, userId));
}

export async function findProfile(db: DbOrTx, userId: string): Promise<ProfileRecord | undefined> {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return row;
}

export async function updateProfile(
  db: DbOrTx,
  userId: string,
  patch: { notificationsEnabled?: boolean; accessibility?: Record<string, boolean> },
): Promise<void> {
  if (Object.keys(patch).length === 0) {
    return;
  }

  await db.update(profiles).set(patch).where(eq(profiles.userId, userId));
}

export async function listRoles(db: DbOrTx, userId: string): Promise<string[]> {
  const rows = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, userId));
  return rows.map((row) => row.role);
}
