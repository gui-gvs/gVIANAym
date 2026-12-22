import { NextResponse } from "next/server";
import { z } from "zod";
import { executionLoadsSchema } from "@/shared/contracts/workouts";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { saveExecutionLoads } from "@/modules/workouts/execution";

const paramsSchema = z.object({ id: z.uuid() });

/** Registra cargas gerais ou por série durante a execução. */
export const PUT = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, executionLoadsSchema);
    const assignment = await saveExecutionLoads(
      getAppDeps(),
      await currentActor(request),
      id,
      input.loads,
    );
    return NextResponse.json(assignment);
  },
);
