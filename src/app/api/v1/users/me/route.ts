import { NextResponse } from "next/server";
import { profileUpdateSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { getAccount, updateAccountProfile } from "@/modules/users/service";

/** Conta do usuário autenticado. CPF aparece somente mascarado. */
export const GET = withErrorHandling(async (request: Request) => {
  const account = await getAccount(getAppDeps(), await currentActor(request));
  return NextResponse.json(account);
});

/** Atualiza nome, username, notificações e acessibilidade. CPF e data de nascimento são rejeitados. */
export const PATCH = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, profileUpdateSchema);
  const account = await updateAccountProfile(getAppDeps(), await currentActor(request), input);
  return NextResponse.json(account);
});
