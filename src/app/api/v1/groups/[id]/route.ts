import { NextResponse } from "next/server";
import { z } from "zod";
import { groupInputSchema } from "@/shared/contracts/groups";
import { assertJsonRequest, readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { archiveGroup, getTrainerGroup, updateGroup } from "@/modules/groups/service";

const paramsSchema = z.object({ id: z.uuid() });
type Context = { params: Promise<{ id: string }> };

/** Detalhe do grupo para o personal: membros com vínculo ativo. */
export const GET = withErrorHandling(async (request: Request, context: Context) => {
  const { id } = parseOrThrow(paramsSchema, await context.params);
  return NextResponse.json(await getTrainerGroup(getAppDeps(), await currentActor(request), id));
});

export const PUT = withErrorHandling(async (request: Request, context: Context) => {
  const { id } = parseOrThrow(paramsSchema, await context.params);
  const input = await readValidJson(request, groupInputSchema);
  return NextResponse.json(await updateGroup(getAppDeps(), await currentActor(request), id, input));
});

/** "Excluir" arquiva o grupo. Os treinos já atribuídos permanecem. */
export const DELETE = withErrorHandling(async (request: Request, context: Context) => {
  assertJsonRequest(request);
  const { id } = parseOrThrow(paramsSchema, await context.params);
  await archiveGroup(getAppDeps(), await currentActor(request), id);
  return NextResponse.json({ status: "archived" });
});
