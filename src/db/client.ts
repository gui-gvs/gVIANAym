import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getServerEnv } from "@/shared/config/env";
import * as schema from "@/db/schema";

/**
 * Cliente do banco. A conexão é criada no primeiro uso, não na importação,
 * para que a aplicação suba e a rota de saúde responda sem banco configurado.
 * Este é o único ponto de acesso ao PostgreSQL (repositórios usam `getDb()`).
 */
export type Database = PostgresJsDatabase<typeof schema>;

let database: Database | undefined;

export function getDb(): Database {
  if (!database) {
    const { DATABASE_URL } = getServerEnv();
    const connection = postgres(DATABASE_URL, { max: 10, prepare: true });
    database = drizzle(connection, { schema });
  }

  return database;
}
