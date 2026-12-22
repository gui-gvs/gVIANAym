import { NextResponse } from "next/server";
import { z } from "zod";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { removeMember } from "@/modules/groups/service";

const paramsSchema = z.object({ id: z.uuid(), studentId: z.uuid() });

/** Personal remove o aluno do grupo. */
export const DELETE = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string; studentId: string }> }) => {
    assertJsonRequest(request);
    const { id, studentId } = parseOrThrow(paramsSchema, await context.params);
    await removeMember(getAppDeps(), await currentActor(request), id, studentId);
    return NextResponse.json({ status: "removed" });
  },
);
