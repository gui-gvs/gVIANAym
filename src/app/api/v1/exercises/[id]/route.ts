import { NextResponse } from "next/server";
import { z } from "zod";
import { exerciseInputSchema } from "@/shared/contracts/exercises";
import { assertJsonRequest, readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import {
  archivePrivateExercise,
  getExercise,
  updatePrivateExercise,
} from "@/modules/exercises/service";

const paramsSchema = z.object({ id: z.uuid() });

export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const exercise = await getExercise(getAppDeps(), await currentActor(request), id);
    return NextResponse.json(exercise);
  },
);

/** Altera o exercício particular (somente o dono; central é imutável). */
export const PATCH = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, exerciseInputSchema);
    const exercise = await updatePrivateExercise(
      getAppDeps(),
      await currentActor(request),
      id,
      input,
    );
    return NextResponse.json(exercise);
  },
);

/** "Excluir" arquiva o exercício; treinos existentes mantêm a referência. */
export const DELETE = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertJsonRequest(request);
    const { id } = parseOrThrow(paramsSchema, await context.params);
    await archivePrivateExercise(getAppDeps(), await currentActor(request), id);
    return NextResponse.json({ status: "archived" });
  },
);
