import { NextResponse } from "next/server";
import { measurementInputSchema } from "@/shared/contracts/evolution";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { createMeasurement, listMyMeasurements } from "@/modules/evolution/service";

/** Medidas do aluno autenticado. */
export const GET = withErrorHandling(async (request: Request) => {
  const measurements = await listMyMeasurements(getAppDeps(), await currentActor(request));
  return NextResponse.json({ measurements });
});

/** Registra uma medida do aluno. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, measurementInputSchema);
  const measurement = await createMeasurement(getAppDeps(), await currentActor(request), input);
  return NextResponse.json(measurement, { status: 201 });
});
