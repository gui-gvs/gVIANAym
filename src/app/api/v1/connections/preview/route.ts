import { NextResponse } from "next/server";
import { connectionCodeInputSchema } from "@/shared/contracts/relationships";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { previewConnection } from "@/modules/relationships/service";

/**
 * Aluno informa o código e vê o nome do personal antes de confirmar. É POST
 * para que o código não apareça em URLs, histórico ou logs de acesso.
 */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, connectionCodeInputSchema);
  const preview = await previewConnection(getAppDeps(), await currentActor(request), input.code);
  return NextResponse.json(preview);
});
