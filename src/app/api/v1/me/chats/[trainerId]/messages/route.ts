import { NextResponse } from "next/server";
import { z } from "zod";
import { messageInputSchema } from "@/shared/contracts/messaging";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { getStudentThread, sendStudentMessage } from "@/modules/messaging/service";

const paramsSchema = z.object({ trainerId: z.uuid() });

export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ trainerId: string }> }) => {
    const { trainerId } = parseOrThrow(paramsSchema, await context.params);
    const thread = await getStudentThread(getAppDeps(), await currentActor(request), trainerId);
    return NextResponse.json(thread);
  },
);

export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ trainerId: string }> }) => {
    const { trainerId } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, messageInputSchema);
    const message = await sendStudentMessage(
      getAppDeps(),
      await currentActor(request),
      trainerId,
      input.body,
    );
    return NextResponse.json(message, { status: 201 });
  },
);
