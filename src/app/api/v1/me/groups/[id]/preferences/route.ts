import { NextResponse } from "next/server";
import { z } from "zod";
import { notifyPreferenceSchema } from "@/shared/contracts/groups";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { setNotifyForStudent } from "@/modules/groups/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Preferência de notificação dos comunicados do grupo. */
export const PUT = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, notifyPreferenceSchema);
    await setNotifyForStudent(
      getAppDeps(),
      await currentActor(request),
      id,
      input.notifyAnnouncements,
    );
    return NextResponse.json({ status: "saved" });
  },
);
