import { defineConfig } from "drizzle-kit";

/**
 * Configuração do Drizzle Kit (geração e aplicação de migrações).
 * A URL vem do ambiente. Não há credencial no repositório.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./src/db/migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  strict: true,
  verbose: true,
});
