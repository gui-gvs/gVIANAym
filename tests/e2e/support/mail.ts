import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

/**
 * Leitura da caixa de saída dos testes E2E. Os e-mails são gravados em arquivos
 * JSON por tests/e2e/support/run-app.mjs. Mantenha o caminho em sincronia.
 */
export const E2E_MAIL_DIR = resolve(process.cwd(), ".tmp", "e2e-mail");

interface StoredMail {
  to: string;
  subject: string;
  text: string;
  sentAt: string;
}

async function mailsTo(email: string): Promise<StoredMail[]> {
  let names: string[];
  try {
    names = await readdir(E2E_MAIL_DIR);
  } catch {
    return [];
  }

  const mails: StoredMail[] = [];
  for (const name of names) {
    const mail = JSON.parse(await readFile(join(E2E_MAIL_DIR, name), "utf8")) as StoredMail;
    if (mail.to === email.toLowerCase()) {
      mails.push(mail);
    }
  }

  return mails.sort((a, b) => a.sentAt.localeCompare(b.sentAt));
}

/**
 * Aguarda o próximo código de seis dígitos enviado ao e-mail. Ignora códigos
 * já vistos, para que um segundo código seja distinguido do primeiro.
 */
export async function waitForCode(email: string, alreadySeen: string[] = []): Promise<string> {
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    const mails = await mailsTo(email);
    for (const mail of mails.reverse()) {
      const match = mail.text.match(/\n\n(\d{6})\n/);
      if (match && !alreadySeen.includes(match[1]!)) {
        return match[1]!;
      }
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }

  throw new Error(`Nenhum código foi enviado para ${email}.`);
}
