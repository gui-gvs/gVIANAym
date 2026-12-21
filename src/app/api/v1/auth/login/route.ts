import { NextResponse } from "next/server";
import { loginSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { sessionSetCookie } from "@/modules/auth/cookies";
import { login } from "@/modules/auth/service";

export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, loginSchema);
  const deps = getAppDeps();
  const session = await login(deps, input, request.headers.get("user-agent"));

  const response = NextResponse.json({ status: "authenticated" });
  response.headers.append(
    "Set-Cookie",
    sessionSetCookie(session.token, session.expiresAt, deps.clock()),
  );
  return response;
});
