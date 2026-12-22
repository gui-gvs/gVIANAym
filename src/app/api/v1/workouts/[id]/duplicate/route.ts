import { NextResponse } from "next/server";
import { z } from "zod";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { duplicateWorkout } from "@/modules/workouts/service";

const paramsSchema = z.object({ id: z.uuid() });

export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertJsonRequest(request);
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const copy = await duplicateWorkout(getAppDeps(), await currentActor(request), id);
    return NextResponse.json(copy, { status: 201 });
  },
);
