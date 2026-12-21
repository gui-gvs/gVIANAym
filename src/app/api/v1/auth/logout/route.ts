import { NextResponse } from "next/server";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { sessionClearCookie } from "@/modules/auth/cookies";
import { currentActor } from "@/modules/auth/http";
import { logout } from "@/modules/auth/service";

/** Encerra a sessão atual. Sem sessão válida, a resposta ainda limpa o cookie. */
export const POST = withErrorHandling(async (request: Request) => {
  assertJsonRequest(request);
  await logout(getAppDeps(), await currentActor(request));

  const response = NextResponse.json({ status: "signed_out" });
  response.headers.append("Set-Cookie", sessionClearCookie());
  return response;
});
