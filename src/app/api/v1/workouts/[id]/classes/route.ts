import { NextResponse } from "next/server";
import { z } from "zod";
import { classAssignSchema } from "@/shared/contracts/workouts";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { assignWorkoutToClass } from "@/modules/workouts/batches";

const paramsSchema = z.object({ id: z.uuid() });

/** Aula compartilhada: vários alunos, com exercícios personalizados opcionais. */
export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, classAssignSchema);
    const result = await assignWorkoutToClass(getAppDeps(), await currentActor(request), id, input);
    return NextResponse.json(result, { status: 201 });
  },
);
