import { NextResponse } from "next/server";
import { z } from "zod";
import { measurementUpdateSchema } from "@/shared/contracts/evolution";
import { assertJsonRequest, readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { deleteMeasurement, updateMeasurement } from "@/modules/evolution/service";

const paramsSchema = z.object({ id: z.uuid() });

export const PATCH = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const input = await readValidJson(request, measurementUpdateSchema);
    const measurement = await updateMeasurement(
      getAppDeps(),
      await currentActor(request),
      id,
      input,
    );
    return NextResponse.json(measurement);
  },
);

export const DELETE = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertJsonRequest(request);
    const { id } = parseOrThrow(paramsSchema, await context.params);
    await deleteMeasurement(getAppDeps(), await currentActor(request), id);
    return NextResponse.json({ status: "deleted" });
  },
);
