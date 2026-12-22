import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { listStudentTrainers } from "@/modules/relationships/service";

/** Personais ativos do aluno autenticado. */
export const GET = withErrorHandling(async (request: Request) => {
  const trainers = await listStudentTrainers(getAppDeps(), await currentActor(request));
  return NextResponse.json({ trainers });
});
