import type { APIRequestContext } from "@playwright/test";

/**
 * Leitura dos códigos do E2E pela caixa de entrada simulada (ADR-0014), pela
 * mesma API que a interface usa. O servidor de teste roda em modo demo.
 */

interface DemoMessage {
  subject: string;
  body: string;
  createdAt: string;
}

/**
 * Aguarda o próximo código de seis dígitos enviado ao e-mail. Ignora códigos
 * já vistos, para que um segundo código seja distinguido do primeiro.
 */
export async function waitForCode(
  request: APIRequestContext,
  email: string,
  alreadySeen: string[] = [],
): Promise<string> {
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    const response = await request.get(`/api/v1/demo/mailbox?email=${encodeURIComponent(email)}`);
    if (response.ok()) {
      const { messages } = (await response.json()) as { messages: DemoMessage[] };
      for (const message of messages) {
        const match = message.body.match(/\n\n(\d{6})\n/);
        if (match && !alreadySeen.includes(match[1]!)) {
          return match[1]!;
        }
      }
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }

  throw new Error(`Nenhum código foi enviado para ${email}.`);
}
