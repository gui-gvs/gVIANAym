import { NextResponse } from "next/server";
import { z } from "zod";
import { reopenSchema } from "@/shared/contracts/workouts";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { reopenAssignment } from "@/modules/workouts/execution";

const paramsSchema = z.object({ id: z.uuid() });

/** Personal reabre um treino não realizado. Só ele pode fazê-lo. */
export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, reopenSchema);
    const assignment = await reopenAssignment(
      getAppDeps(),
      await currentActor(request),
      id,
      input.periodEnd,
    );
    return NextResponse.json(assignment);
  },
);
