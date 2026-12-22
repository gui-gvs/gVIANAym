import { NextResponse } from "next/server";
import { z } from "zod";
import { groupInputSchema } from "@/shared/contracts/groups";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { createGroup, listTrainerGroups } from "@/modules/groups/service";

/** Grupos do personal autenticado. Use ?archived=1 para incluir arquivados. */
export const GET = withErrorHandling(async (request: Request) => {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const query = parseOrThrow(
    z.object({ archived: z.enum(["0", "1"]).optional() }).strict(),
    params,
  );
  const groups = await listTrainerGroups(
    getAppDeps(),
    await currentActor(request),
    query.archived === "1",
  );
  return NextResponse.json({ groups });
});

export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, groupInputSchema);
  const group = await createGroup(getAppDeps(), await currentActor(request), input);
  return NextResponse.json(group, { status: 201 });
});
