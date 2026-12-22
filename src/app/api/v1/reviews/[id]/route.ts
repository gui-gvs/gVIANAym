import { NextResponse } from "next/server";
import { z } from "zod";
import { reviewUpdateSchema } from "@/shared/contracts/reviews";
import { assertJsonRequest, readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { removeReview, updateReview } from "@/modules/reviews/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Aluno edita a própria avaliação. */
export const PATCH = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, reviewUpdateSchema);
    const review = await updateReview(getAppDeps(), await currentActor(request), id, input);
    return NextResponse.json(review);
  },
);

/** Aluno remove a própria avaliação (remoção lógica). */
export const DELETE = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertJsonRequest(request);
    const { id } = parseOrThrow(paramsSchema, await context.params);
    await removeReview(getAppDeps(), await currentActor(request), id);
    return NextResponse.json({ status: "removed" });
  },
);
