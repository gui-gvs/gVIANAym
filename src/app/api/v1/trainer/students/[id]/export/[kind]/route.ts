import { z } from "zod";
import { studentExportKindSchema } from "@/shared/contracts/reports";
import { csvDownload } from "@/shared/http/download";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { exportStudentCsv } from "@/modules/reports/service";

const paramsSchema = z.object({ id: z.uuid(), kind: studentExportKindSchema });

/** CSV de um aluno com vínculo ativo: treinos, medidas, metas ou frequência. */
export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string; kind: string }> }) => {
    const { id, kind } = parseOrThrow(paramsSchema, await context.params);
    const content = await exportStudentCsv(getAppDeps(), await currentActor(request), kind, id);
    return csvDownload(content, `${kind}-aluno.csv`);
  },
);
