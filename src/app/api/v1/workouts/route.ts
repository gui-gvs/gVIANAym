import { NextResponse } from "next/server";
import { workoutInputSchema, workoutListQuerySchema } from "@/shared/contracts/workouts";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { createWorkout, listWorkouts } from "@/modules/workouts/service";

/** Treinos do personal autenticado (somente os de sua autoria). */
export const GET = withErrorHandling(async (request: Request) => {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const query = parseOrThrow(workoutListQuerySchema, params);
  const workouts = await listWorkouts(getAppDeps(), await currentActor(request), query.status);
  return NextResponse.json({ workouts });
});

export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, workoutInputSchema);
  const workout = await createWorkout(getAppDeps(), await currentActor(request), input);
  return NextResponse.json(workout, { status: 201 });
});
