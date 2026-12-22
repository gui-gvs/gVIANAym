import { NextResponse } from "next/server";
import { z } from "zod";
import { reviewInputSchema } from "@/shared/contracts/reviews";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { createReview, getTrainerReviews } from "@/modules/reviews/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Avaliações públicas do personal, com resumo e permissão de avaliar. */
export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const view = await getTrainerReviews(getAppDeps(), await currentActor(request), id);
    return NextResponse.json(view);
  },
);

/** Aluno cria a avaliação do personal (uma por par). */
export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, reviewInputSchema);
    const review = await createReview(getAppDeps(), await currentActor(request), id, input);
    return NextResponse.json(review, { status: 201 });
  },
);
