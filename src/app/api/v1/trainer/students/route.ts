import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { listTrainerStudents } from "@/modules/relationships/service";

/** Alunos com vínculo ativo do personal autenticado. */
export const GET = withErrorHandling(async (request: Request) => {
  const students = await listTrainerStudents(getAppDeps(), await currentActor(request));
  return NextResponse.json({ students });
});
