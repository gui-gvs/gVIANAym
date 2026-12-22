import { NextResponse } from "next/server";
import { z } from "zod";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { leaveGroup } from "@/modules/groups/service";

const paramsSchema = z.object({ id: z.uuid() });

/** O aluno sai do grupo. O histórico de treinos e resultados individuais é preservado. */
export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertJsonRequest(request);
    const { id } = parseOrThrow(paramsSchema, await context.params);
    await leaveGroup(getAppDeps(), await currentActor(request), id);
    return NextResponse.json({ status: "left" });
  },
);
