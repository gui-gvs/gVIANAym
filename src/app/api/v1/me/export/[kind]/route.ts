import { z } from "zod";
import { studentExportKindSchema } from "@/shared/contracts/reports";
import { csvDownload } from "@/shared/http/download";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { parseOrThrow } from "@/shared/validation/parse";
import { currentActor } from "@/modules/auth/http";
import { exportStudentCsv } from "@/modules/reports/service";

const paramsSchema = z.object({ kind: studentExportKindSchema });

/** CSV dos próprios dados do aluno. */
export const GET = withErrorHandling(
  async (request: Request, context: { params: Promise<{ kind: string }> }) => {
    const { kind } = parseOrThrow(paramsSchema, await context.params);
    const content = await exportStudentCsv(getAppDeps(), await currentActor(request), kind);
    return csvDownload(content, `meus-${kind}.csv`);
  },
);
