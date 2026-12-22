import { NextResponse } from "next/server";
import { z } from "zod";
import { trainerGoalSchema } from "@/shared/contracts/goals";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { createTrainerGoal, listStudentGoalsForTrainer } from "@/modules/goals/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Metas do aluno visíveis ao personal com vínculo ativo. */
export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const goals = await listStudentGoalsForTrainer(getAppDeps(), await currentActor(request), id);
    return NextResponse.json({ goals });
  },
);

/** Personal cria meta para o aluno. O aluno é informado pelo vínculo ativo. */
export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, trainerGoalSchema.omit({ studentId: true }));
    const goal = await createTrainerGoal(getAppDeps(), await currentActor(request), {
      ...input,
      studentId: id,
    });
    return NextResponse.json(goal, { status: 201 });
  },
);
