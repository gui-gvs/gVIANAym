import { NextResponse } from "next/server";
import { exerciseInputSchema, exerciseListQuerySchema } from "@/shared/contracts/exercises";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { createPrivateExercise, listExercises } from "@/modules/exercises/service";

/** Biblioteca visível ao personal: central + particulares próprios ou autorizados. */
export const GET = withErrorHandling(async (request: Request) => {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filters = parseOrThrow(exerciseListQuerySchema, params);
  const exercises = await listExercises(getAppDeps(), await currentActor(request), filters);
  return NextResponse.json({ exercises });
});

/** Cria exercício particular do personal autenticado. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, exerciseInputSchema);
  const exercise = await createPrivateExercise(getAppDeps(), await currentActor(request), input);
  return NextResponse.json(exercise, { status: 201 });
});
