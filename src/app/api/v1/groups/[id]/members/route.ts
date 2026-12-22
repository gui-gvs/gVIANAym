import { NextResponse } from "next/server";
import { z } from "zod";
import { addMemberSchema } from "@/shared/contracts/groups";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { addMember } from "@/modules/groups/service";

const paramsSchema = z.object({ id: z.uuid() });

export const POST = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, addMemberSchema);
    await addMember(getAppDeps(), await currentActor(request), id, input.studentId);
    return NextResponse.json({ status: "added" }, { status: 201 });
  },
);
