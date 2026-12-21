import { NextResponse } from "next/server";
import { changePasswordSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { changePassword } from "@/modules/users/service";

/** Troca de senha com confirmação da senha atual. Encerra as outras sessões. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, changePasswordSchema);
  const result = await changePassword(getAppDeps(), await currentActor(request), input);

  return NextResponse.json({ status: "password_changed", revokedSessions: result.revokedSessions });
});
