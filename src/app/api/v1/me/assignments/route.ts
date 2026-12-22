import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { listStudentAssignments } from "@/modules/workouts/service";

/** Treinos recebidos pelo aluno autenticado, de todos os personais. */
export const GET = withErrorHandling(async (request: Request) => {
  const assignments = await listStudentAssignments(getAppDeps(), await currentActor(request));
  return NextResponse.json({ assignments });
});
