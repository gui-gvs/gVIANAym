import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { getStudentDashboard } from "@/modules/dashboard/service";

/** Início do aluno: treinos em aberto, personais, avisos e metas. */
export const GET = withErrorHandling(async (request: Request) => {
  const dashboard = await getStudentDashboard(getAppDeps(), await currentActor(request));
  return NextResponse.json(dashboard);
});
