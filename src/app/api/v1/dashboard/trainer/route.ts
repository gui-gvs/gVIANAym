import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { getTrainerDashboard } from "@/modules/dashboard/service";

/** Painel inicial do personal. */
export const GET = withErrorHandling(async (request: Request) => {
  const dashboard = await getTrainerDashboard(getAppDeps(), await currentActor(request));
  return NextResponse.json(dashboard);
});
