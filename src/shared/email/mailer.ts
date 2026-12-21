import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { AppError } from "@/shared/errors/app-error";
import type { Database } from "@/db/client";
import { resolveMailTransport, type ServerEnv } from "@/shared/config/env";
import { DemoMailer } from "@/shared/email/demo-mailer";

/**
 * Envio de e-mail por adaptador configurável (ADR-0008, ADR-0012).
 * Nenhum fornecedor é escolhido aqui. O código depende só da interface `Mailer`.
 */

export interface OutgoingMessage {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(message: OutgoingMessage): Promise<void>;
}

/** Usado quando não há transporte configurado: falha de forma explícita e segura. */
export const unavailableMailer: Mailer = {
  async send() {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "O envio de e-mails não está configurado. Tente novamente mais tarde.",
    );
  },
};

/** Guarda as mensagens em memória. Usado em testes unitários e de integração. */
export class MemoryMailer implements Mailer {
  readonly messages: OutgoingMessage[] = [];

  async send(message: OutgoingMessage): Promise<void> {
    this.messages.push(message);
  }

  /** Último texto enviado para o destinatário informado. */
  lastTextTo(to: string): string | undefined {
    return [...this.messages].reverse().find((message) => message.to === to)?.text;
  }
}

/**
 * Caixa de saída em arquivos JSON, para desenvolvimento e testes de ponta a ponta.
 * O ambiente recusa essa opção em produção (ver env.ts).
 */
export class OutboxMailer implements Mailer {
  constructor(private readonly directory: string) {}

  async send(message: OutgoingMessage): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    const name = `${Date.now()}-${randomUUID()}.json`;
    await writeFile(
      join(this.directory, name),
      JSON.stringify({ ...message, sentAt: new Date().toISOString() }),
      "utf8",
    );
  }
}

/** Envio por SMTP, com URL de conexão vinda do ambiente. */
export function createSmtpMailer(url: string, from: string): Mailer {
  const transport = nodemailer.createTransport(url);

  return {
    async send(message) {
      try {
        await transport.sendMail({
          from,
          to: message.to,
          subject: message.subject,
          text: message.text,
        });
      } catch (cause) {
        throw new AppError(
          "SERVICE_UNAVAILABLE",
          "Não foi possível enviar o e-mail. Tente novamente mais tarde.",
          {
            cause,
          },
        );
      }
    },
  };
}

/** Escolhe o transporte a partir do ambiente validado. */
export function createMailerFromEnv(env: ServerEnv, db: Database): Mailer {
  const transport = resolveMailTransport(env);

  if (transport === "smtp" && env.SMTP_URL && env.MAIL_FROM) {
    return createSmtpMailer(env.SMTP_URL, env.MAIL_FROM);
  }
  if (transport === "outbox" && env.MAIL_OUTBOX_DIR) {
    return new OutboxMailer(env.MAIL_OUTBOX_DIR);
  }
  if (transport === "demo") {
    return new DemoMailer(db);
  }

  return unavailableMailer;
}
