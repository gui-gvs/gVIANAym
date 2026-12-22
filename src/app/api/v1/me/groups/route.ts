import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { listStudentGroups } from "@/modules/groups/service";

/** Grupos de que o aluno participa. */
export const GET = withErrorHandling(async (request: Request) => {
  const groups = await listStudentGroups(getAppDeps(), await currentActor(request));
  return NextResponse.json({ groups });
});
