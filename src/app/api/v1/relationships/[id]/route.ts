import { NextResponse } from "next/server";
import { z } from "zod";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { endRelationship } from "@/modules/relationships/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Aluno ou personal encerra o vínculo. Vínculo alheio responde como inexistente. */
export const DELETE = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertJsonRequest(request);
    const { id } = parseOrThrow(paramsSchema, await context.params);
    await endRelationship(getAppDeps(), await currentActor(request), id);
    return NextResponse.json({ status: "ended" });
  },
);
