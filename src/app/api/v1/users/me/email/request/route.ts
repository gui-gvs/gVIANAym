import { NextResponse } from "next/server";
import { requestEmailChangeSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { requestEmailChange } from "@/modules/users/service";

/** Inicia a troca de e-mail: exige a senha atual e envia o código ao novo endereço. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, requestEmailChangeSchema);
  await requestEmailChange(getAppDeps(), await currentActor(request), input);

  return NextResponse.json({ message: "Enviamos um código para o novo e-mail." });
});
