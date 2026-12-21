import { NextResponse } from "next/server";
import { emailSchema } from "@/shared/contracts/account";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { listDemoMessages } from "@/modules/auth/demo-mailbox";

/**
 * Caixa de entrada simulada (ADR-0014). Responde 404 fora do modo demo.
 * Nunca habilitar em produção: a rota expõe os códigos enviados.
 */
export const GET = withErrorHandling(async (request: Request) => {
  const email = parseOrThrow(emailSchema, new URL(request.url).searchParams.get("email") ?? "");
  const result = await listDemoMessages(getAppDeps(), email);

  return NextResponse.json(result);
});
