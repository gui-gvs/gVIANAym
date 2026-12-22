import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getServerEnv } from "@/shared/config/env";
import * as schema from "@/db/schema";

/**
 * Cliente do banco. Este é o único ponto de criação de conexões; repositórios
 * recebem `Database` ou uma transação `Tx` por parâmetro.
 */
export type Database = PostgresJsDatabase<typeof schema> & {
  /** Conexão subjacente, usada para encerrá-la (testes, scripts). */
  $client: postgres.Sql;
};

/** Transação aberta por `db.transaction(...)`. */
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Onde um repositório pode executar: conexão comum ou transação. */
export type DbOrTx = Database | Tx;

export function createDatabase(url: string): Database {
  // Avisos do PostgreSQL (NOTICE, como truncar em cascata) não são erros: não poluem a saída.
  const connection = postgres(url, { max: 10, prepare: true, onnotice: () => {} });
  const db = drizzle(connection, { schema });
  return Object.assign(db, { $client: connection });
}

let database: Database | undefined;

/** Conexão compartilhada da aplicação, criada no primeiro uso. */
export function getDb(): Database {
  if (!database) {
    database = createDatabase(getServerEnv().DATABASE_URL);
  }

  return database;
}
