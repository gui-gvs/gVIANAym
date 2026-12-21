import { NextResponse } from "next/server";
import { z } from "zod";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { revokeSession } from "@/modules/auth/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Encerra uma sessão do próprio usuário. Sessão de outro usuário responde como inexistente. */
export const DELETE = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertJsonRequest(request);
    const { id } = parseOrThrow(paramsSchema, await context.params);
    await revokeSession(getAppDeps(), await currentActor(request), id);

    return NextResponse.json({ status: "revoked" });
  },
);
