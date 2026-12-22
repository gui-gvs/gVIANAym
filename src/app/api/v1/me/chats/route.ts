import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { listMyChats } from "@/modules/messaging/service";

/** Conversas do aluno, uma por personal com quem ele já teve vínculo. */
export const GET = withErrorHandling(async (request: Request) => {
  const chats = await listMyChats(getAppDeps(), await currentActor(request));
  return NextResponse.json({ chats });
});
