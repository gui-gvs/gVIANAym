import { NextResponse } from "next/server";
import { confirmEmailChangeSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { confirmEmailChange } from "@/modules/users/service";

/** Confirma o novo e-mail com o código. Só o dono do novo endereço recebe o código. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, confirmEmailChangeSchema);
  const account = await confirmEmailChange(getAppDeps(), await currentActor(request), input);

  return NextResponse.json(account);
});
