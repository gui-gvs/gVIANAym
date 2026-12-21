import { NextResponse } from "next/server";
import { accountDeletionRequestSchema } from "@/shared/contracts/account";
import { assertJsonRequest, readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { cancelAccountDeletion, requestAccountDeletion } from "@/modules/users/service";

/**
 * Pedido de exclusão: inicia o período de recuperação de sete dias (AGENTS §6).
 * A exclusão física não é executada nesta etapa (ver PROGRESSO.md).
 */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, accountDeletionRequestSchema);
  const result = await requestAccountDeletion(getAppDeps(), await currentActor(request), input);

  return NextResponse.json({ status: "pending_deletion", ...result });
});

/** Cancela o pedido de exclusão dentro do período de recuperação. */
export const DELETE = withErrorHandling(async (request: Request) => {
  assertJsonRequest(request);
  await cancelAccountDeletion(getAppDeps(), await currentActor(request));

  return NextResponse.json({ status: "active" });
});
