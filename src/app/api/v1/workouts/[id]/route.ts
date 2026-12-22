import { NextResponse } from "next/server";
import { z } from "zod";
import { workoutInputSchema } from "@/shared/contracts/workouts";
import { assertJsonRequest, readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { archiveWorkout, getWorkout, updateWorkout } from "@/modules/workouts/service";

const paramsSchema = z.object({ id: z.uuid() });
type Context = { params: Promise<{ id: string }> };

export const GET = withErrorHandling(async (request: Request, context: Context) => {
  const { id } = parseOrThrow(paramsSchema, await context.params);
  return NextResponse.json(await getWorkout(getAppDeps(), await currentActor(request), id));
});

/** Substitui nome, descrição e exercícios do modelo (somente o autor). */
export const PUT = withErrorHandling(async (request: Request, context: Context) => {
  const { id } = parseOrThrow(paramsSchema, await context.params);
  const input = await readValidJson(request, workoutInputSchema);
  const workout = await updateWorkout(getAppDeps(), await currentActor(request), id, input);
  return NextResponse.json(workout);
});

/** "Excluir" arquiva o treino. Atribuições existentes continuam íntegras. */
export const DELETE = withErrorHandling(async (request: Request, context: Context) => {
  assertJsonRequest(request);
  const { id } = parseOrThrow(paramsSchema, await context.params);
  await archiveWorkout(getAppDeps(), await currentActor(request), id);
  return NextResponse.json({ status: "archived" });
});
