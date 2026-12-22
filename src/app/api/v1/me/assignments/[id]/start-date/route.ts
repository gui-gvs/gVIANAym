import { NextResponse } from "next/server";
import { z } from "zod";
import { chooseStartSchema } from "@/shared/contracts/workouts";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { chooseStartDate } from "@/modules/workouts/execution";

const paramsSchema = z.object({ id: z.uuid() });

/** Aluno escolhe o dia de início (somente início flexível, uma vez). */
export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, chooseStartSchema);
    const assignment = await chooseStartDate(
      getAppDeps(),
      await currentActor(request),
      id,
      input.date,
    );
    return NextResponse.json(assignment);
  },
);
