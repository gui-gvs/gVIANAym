import { NextResponse } from "next/server";
import { blockStudentSchema } from "@/shared/contracts/relationships";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { blockStudent, listBlocks } from "@/modules/relationships/service";

/** Bloqueios ativos do personal. */
export const GET = withErrorHandling(async (request: Request) => {
  const blocks = await listBlocks(getAppDeps(), await currentActor(request));
  return NextResponse.json({ blocks });
});

/** Bloqueia um aluno. Impede novas conexões e mensagens (REQUISITOS §7). */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, blockStudentSchema);
  const block = await blockStudent(getAppDeps(), await currentActor(request), input.studentId);
  return NextResponse.json(block, { status: 201 });
});
