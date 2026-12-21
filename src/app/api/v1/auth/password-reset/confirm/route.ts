import { NextResponse } from "next/server";
import { passwordResetConfirmSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { confirmPasswordReset } from "@/modules/auth/service";

/** Troca a senha com o código e encerra todas as sessões. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, passwordResetConfirmSchema);
  await confirmPasswordReset(getAppDeps(), input);

  return NextResponse.json({ status: "password_reset" });
});
