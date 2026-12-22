import { NextResponse } from "next/server";
import { z } from "zod";
import { noteInputSchema } from "@/shared/contracts/messaging";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { createNote, listTrainerNotesFor } from "@/modules/messaging/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Anotações do personal sobre o aluno (somente as criadas por ele). */
export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const notes = await listTrainerNotesFor(getAppDeps(), await currentActor(request), id);
    return NextResponse.json({ notes });
  },
);

export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, noteInputSchema);
    const note = await createNote(getAppDeps(), await currentActor(request), id, input);
    return NextResponse.json(note, { status: 201 });
  },
);
