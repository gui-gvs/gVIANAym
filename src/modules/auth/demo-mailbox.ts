import { desc, eq } from "drizzle-orm";
import { demoMailbox } from "@/db/schema";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import type { DemoMailboxView } from "@/shared/contracts/views";

/**
 * Leitura da caixa de entrada simulada (ADR-0014). Só existe no modo demo:
 * fora dele a rota responde NOT_FOUND, como se não existisse.
 */
export async function listDemoMessages(deps: AppDeps, email: string): Promise<DemoMailboxView> {
  if (!deps.demoMailbox) {
    throw new AppError("NOT_FOUND", "Recurso não encontrado.");
  }

  const rows = await deps.db
    .select({
      id: demoMailbox.id,
      subject: demoMailbox.subject,
      body: demoMailbox.body,
      createdAt: demoMailbox.createdAt,
    })
    .from(demoMailbox)
    .where(eq(demoMailbox.recipient, email.toLowerCase()))
    .orderBy(desc(demoMailbox.createdAt))
    .limit(10);

  return {
    messages: rows.map((row) => ({
      id: row.id,
      subject: row.subject,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
