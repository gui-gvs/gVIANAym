import { withErrorHandling } from "@/shared/http/route-handler";
import { csvDownload } from "@/shared/http/download";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { exportTrainerStudentsCsv } from "@/modules/reports/service";

/** CSV da lista de alunos com vínculo ativo. */
export const GET = withErrorHandling(async (request: Request) => {
  const content = await exportTrainerStudentsCsv(getAppDeps(), await currentActor(request));
  return csvDownload(content, "alunos.csv");
});
