import { NextResponse } from "next/server";
import { passwordResetRequestSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { requestPasswordReset } from "@/modules/auth/service";

/** Pede o código de recuperação. A resposta é sempre a mesma (ADR-0012). */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, passwordResetRequestSchema);
  await requestPasswordReset(getAppDeps(), input);

  return NextResponse.json({
    message: "Se a conta existir e estiver confirmada, enviamos um código para o e-mail.",
  });
});
