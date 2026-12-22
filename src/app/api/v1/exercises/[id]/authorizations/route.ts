import { NextResponse } from "next/server";
import { z } from "zod";
import { grantAuthorizationSchema } from "@/shared/contracts/exercises";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { grantAuthorization, listAuthorizations } from "@/modules/exercises/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Personais autorizados a usar o exercício particular (somente o dono vê). */
export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const authorizations = await listAuthorizations(getAppDeps(), await currentActor(request), id);
    return NextResponse.json({ authorizations });
  },
);

/** Autoriza outro personal habilitado, pelo usuário dele. */
export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, grantAuthorizationSchema);
    const authorization = await grantAuthorization(
      getAppDeps(),
      await currentActor(request),
      id,
      input.username,
    );
    return NextResponse.json(authorization, { status: 201 });
  },
);
