import { NextResponse } from "next/server";
import { z } from "zod";
import { assignWorkoutSchema } from "@/shared/contracts/workouts";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { assignWorkout } from "@/modules/workouts/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Atribui o treino a um aluno com vínculo ativo. Cria cópia imutável. */
export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, assignWorkoutSchema);
    const assignment = await assignWorkout(getAppDeps(), await currentActor(request), id, input);
    return NextResponse.json(assignment, { status: 201 });
  },
);
