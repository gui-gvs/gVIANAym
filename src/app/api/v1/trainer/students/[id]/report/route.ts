import { z } from "zod";
import { withErrorHandling } from "@/shared/http/route-handler";
import { pdfDownload } from "@/shared/http/download";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { exportStudentPdf } from "@/modules/reports/service";

const paramsSchema = z.object({ id: z.uuid() });

/** Relatório PDF de um aluno com vínculo ativo. */
export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const { id } = parseOrThrow(paramsSchema, await context.params);
    const bytes = await exportStudentPdf(getAppDeps(), await currentActor(request), id);
    return pdfDownload(bytes, "relatorio-aluno.pdf");
  },
);
