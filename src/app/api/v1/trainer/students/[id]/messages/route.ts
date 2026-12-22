import { NextResponse } from "next/server";
import { z } from "zod";
import { messageInputSchema } from "@/shared/contracts/messaging";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { getTrainerThread, sendTrainerMessage } from "@/modules/messaging/service";

const paramsSchema = z.object({ id: z.uuid() });

export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const thread = await getTrainerThread(getAppDeps(), await currentActor(request), id);
    return NextResponse.json(thread);
  },
);

export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, messageInputSchema);
    const message = await sendTrainerMessage(
      getAppDeps(),
      await currentActor(request),
      id,
      input.body,
    );
    return NextResponse.json(message, { status: 201 });
  },
);
