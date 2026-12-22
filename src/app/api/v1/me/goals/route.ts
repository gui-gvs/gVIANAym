import { NextResponse } from "next/server";
import { personalGoalSchema } from "@/shared/contracts/goals";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { createPersonalGoal, listMyGoals } from "@/modules/goals/service";

/** Metas do aluno autenticado: pessoais e as criadas pelo personal. */
export const GET = withErrorHandling(async (request: Request) => {
  const goals = await listMyGoals(getAppDeps(), await currentActor(request));
  return NextResponse.json({ goals });
});

/** Cria meta pessoal do aluno. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, personalGoalSchema);
  const goal = await createPersonalGoal(getAppDeps(), await currentActor(request), input);
  return NextResponse.json(goal, { status: 201 });
});
