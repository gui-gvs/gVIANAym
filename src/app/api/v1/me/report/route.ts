import { withErrorHandling } from "@/shared/http/route-handler";
import { pdfDownload } from "@/shared/http/download";
import { getAppDeps } from "@/shared/deps";
import { currentActor } from "@/modules/auth/http";
import { exportStudentPdf } from "@/modules/reports/service";

/** Relatório PDF dos próprios dados do aluno. */
export const GET = withErrorHandling(async (request: Request) => {
  const bytes = await exportStudentPdf(getAppDeps(), await currentActor(request));
  return pdfDownload(bytes, "meu-relatorio.pdf");
});
