import { NextResponse } from "next/server";
import { z } from "zod";
import { goalUpdateSchema } from "@/shared/contracts/goals";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { updateGoal } from "@/modules/goals/service";

const paramsSchema = z.object({ id: z.uuid() });

/**
 * Atualiza uma meta. Aluno e personal usam a mesma rota; o serviço decide o
 * que cada um pode alterar.
 */
export const PATCH = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, goalUpdateSchema);
    const goal = await updateGoal(getAppDeps(), await currentActor(request), id, input);
    return NextResponse.json(goal);
  },
);
