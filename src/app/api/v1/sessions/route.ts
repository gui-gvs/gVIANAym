import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { listSessions } from "@/modules/auth/service";

/** Sessões ativas do usuário autenticado. Nunca expõe o token. */
export const GET = withErrorHandling(async (request: Request) => {
  const result = await listSessions(getAppDeps(), await currentActor(request));
  return NextResponse.json(result);
});
