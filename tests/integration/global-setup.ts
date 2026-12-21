import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import EmbeddedPostgres from "embedded-postgres";
import type { TestProject } from "vitest/node";
import { createDatabase } from "@/db/client";

/**
 * Prepara o PostgreSQL dos testes de integração.
 *
 * - Se `TEST_DATABASE_URL` estiver definida (CI, ou banco local já existente),
 *   usa esse banco e não o apaga.
 * - Caso contrário, sobe um PostgreSQL embarcado temporário, que é removido ao final.
 *
 * Em ambos os casos aplica as migrações versionadas em `src/db/migrations`.
 */

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

const migrationsFolder = join(process.cwd(), "src/db/migrations");

export default async function setup(project: TestProject) {
  const external = process.env.TEST_DATABASE_URL;

  if (external) {
    assertDedicatedTestDatabase(external);
    await runMigrations(external);
    project.provide("databaseUrl", external);
    return;
  }

  const dataDir = await mkdtemp(join(tmpdir(), "gvianaym-pg-"));
  const password = randomBytes(16).toString("hex");
  const port = 55000 + Math.floor(Math.random() * 5000);
  const server = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "gvianaym_test",
    password,
    port,
    persistent: false,
    onLog: () => {},
    onError: () => {},
  });

  await server.initialise();
  await server.start();
  await server.createDatabase("gvianaym_test");

  const url = `postgres://gvianaym_test:${password}@localhost:${port}/gvianaym_test`;
  await runMigrations(url);
  project.provide("databaseUrl", url);

  return async () => {
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  };
}

/**
 * Os testes truncam as tabelas. Por isso recusam qualquer banco cujo nome não
 * termine em "_test", para não apagar dados de desenvolvimento por engano.
 */
function assertDedicatedTestDatabase(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, "");

  if (!/_test$/.test(name)) {
    throw new Error(
      `TEST_DATABASE_URL deve apontar para um banco dedicado a testes (nome terminando em "_test"). Recebido: "${name}".`,
    );
  }
}

async function runMigrations(url: string): Promise<void> {
  const db = createDatabase(url);
  await migrate(db, { migrationsFolder });
  await db.$client.end();
}
