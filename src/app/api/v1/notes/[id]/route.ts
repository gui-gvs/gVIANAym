import { NextResponse } from "next/server";
import { z } from "zod";
import { noteUpdateSchema } from "@/shared/contracts/messaging";
import { assertJsonRequest, readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { archiveNote, updateNote } from "@/modules/messaging/service";

const paramsSchema = z.object({ id: z.uuid() });

export const PATCH = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, noteUpdateSchema);
    const note = await updateNote(getAppDeps(), await currentActor(request), id, input);
    return NextResponse.json(note);
  },
);

/** Arquivamento lógico da anotação pelo autor. */
export const DELETE = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertJsonRequest(request);
    const { id } = parseOrThrow(paramsSchema, await context.params);
    await archiveNote(getAppDeps(), await currentActor(request), id);
    return NextResponse.json({ status: "archived" });
  },
);
