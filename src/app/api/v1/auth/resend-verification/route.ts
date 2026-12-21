import { NextResponse } from "next/server";
import { resendVerificationSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { resendVerification } from "@/modules/auth/service";

/** Reenvia o código de confirmação. A resposta não revela se a conta existe. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, resendVerificationSchema);
  await resendVerification(getAppDeps(), input);

  return NextResponse.json({ message: "Se a conta estiver pendente, um novo código foi enviado." });
});
