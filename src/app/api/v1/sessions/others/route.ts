import { NextResponse } from "next/server";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { revokeOtherSessions } from "@/modules/auth/service";

/** Encerra todas as outras sessões, mantendo a atual. */
export const DELETE = withErrorHandling(async (request: Request) => {
  assertJsonRequest(request);
  const revoked = await revokeOtherSessions(getAppDeps(), await currentActor(request));
  return NextResponse.json({ status: "revoked", revokedSessions: revoked });
});
