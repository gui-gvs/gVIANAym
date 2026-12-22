import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { listTrainerChats } from "@/modules/messaging/service";

/** Conversas do personal, uma por aluno com vínculo ativo. */
export const GET = withErrorHandling(async (request: Request) => {
  const chats = await listTrainerChats(getAppDeps(), await currentActor(request));
  return NextResponse.json({ chats });
});
