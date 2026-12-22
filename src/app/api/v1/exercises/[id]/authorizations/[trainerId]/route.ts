import { NextResponse } from "next/server";
import { z } from "zod";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { revokeAuthorization } from "@/modules/exercises/service";

const paramsSchema = z.object({ id: z.uuid(), trainerId: z.uuid() });

/** Retira a autorização de um personal. Treinos já criados continuam íntegros. */
export const DELETE = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string; trainerId: string }> }) => {
    assertJsonRequest(request);
    const { id, trainerId } = parseOrThrow(paramsSchema, await context.params);
    await revokeAuthorization(getAppDeps(), await currentActor(request), id, trainerId);
    return NextResponse.json({ status: "revoked" });
  },
);
