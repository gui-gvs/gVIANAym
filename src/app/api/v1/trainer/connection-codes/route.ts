import { NextResponse } from "next/server";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { createConnectionCode } from "@/modules/relationships/service";

/** Personal gera um código de conexão de uso único, válido por 24 horas. */
export const POST = withErrorHandling(async (request: Request) => {
  assertJsonRequest(request);
  const code = await createConnectionCode(getAppDeps(), await currentActor(request));
  return NextResponse.json(code, { status: 201 });
});
