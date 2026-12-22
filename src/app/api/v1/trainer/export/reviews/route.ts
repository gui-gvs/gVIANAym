import { withErrorHandling } from "@/shared/http/route-handler";
import { csvDownload } from "@/shared/http/download";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { exportTrainerReviewsCsv } from "@/modules/reports/service";

/** CSV das avaliações recebidas pelo personal. */
export const GET = withErrorHandling(async (request: Request) => {
  const content = await exportTrainerReviewsCsv(getAppDeps(), await currentActor(request));
  return csvDownload(content, "avaliacoes.csv");
});
