import { NextResponse } from "next/server";
import { z } from "zod";
import { assignGroupSchema } from "@/shared/contracts/workouts";
import { readJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { assignWorkoutToGroup } from "@/modules/workouts/batches";

const paramsSchema = z.object({ id: z.uuid() });
const bodySchema = z.object({ workoutId: z.uuid({ message: "Escolha um treino." }) }).strict();

/** Atribui um treino a todos os membros elegíveis do grupo (vínculo ativo, não bloqueados). */
export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const raw = (await readJson(request)) as Record<string, unknown>;
    const { workoutId } = parseOrThrow(bodySchema, { workoutId: raw.workoutId });
    const schedule = parseOrThrow(assignGroupSchema, withoutKey(raw, "workoutId"));
    const result = await assignWorkoutToGroup(
      getAppDeps(),
      await currentActor(request),
      workoutId,
      id,
      schedule,
    );
    return NextResponse.json(result, { status: 201 });
  },
);

function withoutKey(source: Record<string, unknown>, key: string): Record<string, unknown> {
  const copy = { ...source };
  delete copy[key];
  return copy;
}
