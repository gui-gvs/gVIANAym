import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { listTrainerAssignments } from "@/modules/workouts/service";

const querySchema = z.object({ studentId: z.uuid().optional() }).strict();

/** Atribuições feitas pelo personal, opcionalmente de um aluno. */
export const GET = withErrorHandling(async (request: Request) => {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const query = parseOrThrow(querySchema, params);
  const assignments = await listTrainerAssignments(
    getAppDeps(),
    await currentActor(request),
    query.studentId,
  );
  return NextResponse.json({ assignments });
});
