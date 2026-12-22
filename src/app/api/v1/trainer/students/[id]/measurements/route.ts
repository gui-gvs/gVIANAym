import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { listStudentMeasurements } from "@/modules/evolution/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Medidas do aluno, somente com vínculo ativo com o personal. */
export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const measurements = await listStudentMeasurements(
      getAppDeps(),
      await currentActor(request),
      id,
    );
    return NextResponse.json({ measurements });
  },
);
