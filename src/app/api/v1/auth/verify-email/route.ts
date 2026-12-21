import { NextResponse } from "next/server";
import { verifyEmailSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { sessionSetCookie } from "@/modules/auth/cookies";
import { verifyEmail } from "@/modules/auth/service";

/** Confirma o e-mail com o código e já abre a sessão. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, verifyEmailSchema);
  const deps = getAppDeps();
  const session = await verifyEmail(deps, input, request.headers.get("user-agent"));

  const response = NextResponse.json({ status: "verified" });
  response.headers.append(
    "Set-Cookie",
    sessionSetCookie(session.token, session.expiresAt, deps.clock()),
  );
  return response;
});
