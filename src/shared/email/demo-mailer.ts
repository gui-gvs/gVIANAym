import type { Database } from "@/db/client";
import { demoMailbox } from "@/db/schema";
import type { Mailer, OutgoingMessage } from "@/shared/email/mailer";

/**
 * Transporte de demonstração (ADR-0014). Não envia nada para fora: grava a
 * mensagem na tabela `demo_mailbox`, de onde a interface a exibe. Nunca é
 * usado em produção (ver resolveMailTransport em env.ts).
 */
export class DemoMailer implements Mailer {
  constructor(private readonly db: Database) {}

  async send(message: OutgoingMessage): Promise<void> {
    await this.db.insert(demoMailbox).values({
      recipient: message.to,
      subject: message.subject,
      body: message.text,
    });
  }
}
