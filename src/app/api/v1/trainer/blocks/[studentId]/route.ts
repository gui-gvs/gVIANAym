import { NextResponse } from "next/server";
import { z } from "zod";
import { assertJsonRequest } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { unblockStudent } from "@/modules/relationships/service";

const paramsSchema = z.object({ studentId: z.uuid() });

/** Desbloqueia o aluno, quando o personal quiser (REQUISITOS §7). */
export const DELETE = withErrorHandling(
  async (request: Request, context: { params: Promise<{ studentId: string }> }) => {
    assertJsonRequest(request);
    const { studentId } = parseOrThrow(paramsSchema, await context.params);
    await unblockStudent(getAppDeps(), await currentActor(request), studentId);
    return NextResponse.json({ status: "unblocked" });
  },
);
