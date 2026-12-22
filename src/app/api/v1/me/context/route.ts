import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { getSessionContext } from "@/modules/users/service";

/** Quem está logado e se tem papel de personal (para a navegação). */
export const GET = withErrorHandling(async (request: Request) => {
  const context = await getSessionContext(getAppDeps(), await currentActor(request));
  return NextResponse.json(context);
});
