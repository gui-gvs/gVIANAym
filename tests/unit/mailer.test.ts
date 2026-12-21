import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MemoryMailer,
  OutboxMailer,
  createMailerFromEnv,
  unavailableMailer,
} from "@/shared/email/mailer";
import { verificationMessage } from "@/shared/email/templates";
import { getServerEnv } from "@/shared/config/env";
import { DemoMailer } from "@/shared/email/demo-mailer";
import type { Database } from "@/db/client";

/** Banco não usado: a fábrica só guarda a referência. */
const fakeDb = {} as Database;

const base = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  APP_SECRET: "y".repeat(32),
};

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "gvianaym-outbox-unit-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("transporte indisponível", () => {
  it("falha com SERVICE_UNAVAILABLE em produção sem configuração de e-mail", async () => {
    const env = getServerEnv({ ...base, NODE_ENV: "production" });
    expect(createMailerFromEnv(env, fakeDb)).toBe(unavailableMailer);

    await expect(
      unavailableMailer.send({ to: "a@example.com", subject: "s", text: "t" }),
    ).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });
});

describe("caixa de saída em arquivos", () => {
  it("grava uma mensagem JSON por envio", async () => {
    const mailer = new OutboxMailer(dir);
    await mailer.send({ to: "a@example.com", subject: "Assunto", text: "Corpo" });

    const files = await readdir(dir);
    expect(files).toHaveLength(1);
    const saved = JSON.parse(await readFile(join(dir, files[0]!), "utf8"));
    expect(saved).toMatchObject({ to: "a@example.com", subject: "Assunto", text: "Corpo" });
    expect(saved.sentAt).toBeTruthy();
  });

  it("é escolhida pelo ambiente quando MAIL_TRANSPORT=outbox", () => {
    const env = getServerEnv({ ...base, MAIL_TRANSPORT: "outbox", MAIL_OUTBOX_DIR: dir });
    expect(createMailerFromEnv(env, fakeDb)).toBeInstanceOf(OutboxMailer);
  });
});

describe("simulação de demonstração (ADR-0014)", () => {
  it("é o padrão fora de produção quando nenhum transporte é configurado", () => {
    const env = getServerEnv(base);
    expect(createMailerFromEnv(env, fakeDb)).toBeInstanceOf(DemoMailer);
  });

  it("é escolhida pelo ambiente quando MAIL_TRANSPORT=demo", () => {
    const env = getServerEnv({ ...base, MAIL_TRANSPORT: "demo" });
    expect(createMailerFromEnv(env, fakeDb)).toBeInstanceOf(DemoMailer);
  });
});

describe("memória (testes)", () => {
  it("guarda mensagens e devolve o último texto enviado a um destinatário", async () => {
    const mailer = new MemoryMailer();
    await mailer.send({ to: "a@example.com", subject: "1", text: "primeiro" });
    await mailer.send({ to: "b@example.com", subject: "2", text: "outro" });
    await mailer.send({ to: "a@example.com", subject: "3", text: "segundo" });

    expect(mailer.lastTextTo("a@example.com")).toBe("segundo");
    expect(mailer.lastTextTo("ninguem@example.com")).toBeUndefined();
  });
});

describe("modelos de verificação", () => {
  it("cada finalidade tem assunto próprio e o código aparece isolado em linha", () => {
    const email = verificationMessage("email", "a@example.com", "123456");
    const reset = verificationMessage("password_reset", "a@example.com", "123456");

    expect(email.subject).not.toBe(reset.subject);
    expect(email.text).toContain("\n\n123456\n");
    expect(reset.text).toContain("redefinir sua senha");
  });
});
