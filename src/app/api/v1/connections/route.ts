import { NextResponse } from "next/server";
import { connectionCodeInputSchema } from "@/shared/contracts/relationships";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { confirmConnection } from "@/modules/relationships/service";

/** Aluno confirma a conexão com o personal indicado pelo código. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, connectionCodeInputSchema);
  const relationship = await confirmConnection(
    getAppDeps(),
    await currentActor(request),
    input.code,
  );
  return NextResponse.json(relationship, { status: 201 });
});
