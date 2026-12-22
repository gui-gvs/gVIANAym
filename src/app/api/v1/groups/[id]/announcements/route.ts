import { NextResponse } from "next/server";
import { z } from "zod";
import { announcementSchema } from "@/shared/contracts/groups";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { listGroupAnnouncements, postAnnouncement } from "@/modules/groups/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Área de comunicados do grupo: personal dono ou aluno membro ativo. */
export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const announcements = await listGroupAnnouncements(
      getAppDeps(),
      await currentActor(request),
      id,
    );
    return NextResponse.json({ announcements });
  },
);

export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, announcementSchema);
    const announcement = await postAnnouncement(
      getAppDeps(),
      await currentActor(request),
      id,
      input.body,
    );
    return NextResponse.json(announcement, { status: 201 });
  },
);
