#!/usr/bin/env node
/**
 * Sobe a aplicação para os testes E2E (webServer do Playwright):
 *
 * 1. Banco: usa E2E_DATABASE_URL se definida (CI); senão sobe um PostgreSQL
 *    embarcado temporário, removido ao encerrar.
 * 2. Aplica as migrações versionadas em src/db/migrations.
 * 3. E-mails vão para arquivos em .tmp/e2e-mail, de onde os testes leem os códigos.
 *    Essa caixa de saída só é permitida fora de produção (ADR-0012).
 * 4. Inicia `next dev` com esse ambiente. APP_SECRET é gerado a cada execução.
 *
 * Os testes leem o mesmo diretório: mantenha `E2E_MAIL_DIR` em sincronia com
 * tests/e2e/support/mail.ts.
 */
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import EmbeddedPostgres from "embedded-postgres";

const root = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const require = createRequire(import.meta.url);
const port = Number(process.env.PORT ?? 3000);
const mailDir = join(root, ".tmp", "e2e-mail");

let embedded;
let dataDir;

async function prepareDatabase() {
  if (process.env.E2E_DATABASE_URL) {
    return process.env.E2E_DATABASE_URL;
  }

  dataDir = await mkdtemp(join(tmpdir(), "gvianaym-e2e-pg-"));
  const password = randomBytes(16).toString("hex");
  const pgPort = 55000 + Math.floor(Math.random() * 5000);
  embedded = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "gvianaym_e2e",
    password,
    port: pgPort,
    persistent: false,
    onLog: () => {},
    onError: () => {},
  });
  await embedded.initialise();
  await embedded.start();
  await embedded.createDatabase("gvianaym_e2e");
  return `postgres://gvianaym_e2e:${password}@localhost:${pgPort}/gvianaym_e2e`;
}

async function main() {
  const databaseUrl = await prepareDatabase();

  const client = postgres(databaseUrl, { max: 1 });
  await migrate(drizzle(client), { migrationsFolder: join(root, "src/db/migrations") });
  await client.end();

  const nextBin = join(dirname(require.resolve("next/package.json")), "dist", "bin", "next");
  const child = spawn(process.execPath, [nextBin, "dev", "--port", String(port)], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      APP_SECRET: randomBytes(32).toString("hex"),
      MAIL_TRANSPORT: "outbox",
      MAIL_OUTBOX_DIR: mailDir,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });

  const shutdown = async (code) => {
    child.kill();
    if (embedded) await embedded.stop();
    if (dataDir) await rm(dataDir, { recursive: true, force: true });
    process.exit(code);
  };

  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
  child.on("exit", (code) => shutdown(code ?? 0));
}

// Caixa de saída limpa a cada execução.
await rm(mailDir, { recursive: true, force: true });
main().catch(async (error) => {
  console.error("Falha ao preparar o ambiente E2E:", error);
  if (embedded) await embedded.stop().catch(() => {});
  process.exit(1);
});
