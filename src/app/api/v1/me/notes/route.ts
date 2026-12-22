import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { listMyNotes } from "@/modules/messaging/service";

/** Observações e avisos destinados ao aluno. */
export const GET = withErrorHandling(async (request: Request) => {
  const notes = await listMyNotes(getAppDeps(), await currentActor(request));
  return NextResponse.json({ notes });
});
