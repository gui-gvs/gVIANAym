import { NextResponse } from "next/server";
import { z } from "zod";
import { reviewReplySchema } from "@/shared/contracts/reviews";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { replyToReview } from "@/modules/reviews/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Personal avaliado responde publicamente (a resposta é substituída ao editar). */
export const PUT = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, reviewReplySchema);
    const review = await replyToReview(getAppDeps(), await currentActor(request), id, input);
    return NextResponse.json(review);
  },
);
