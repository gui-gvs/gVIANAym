import { NextResponse } from "next/server";
import { withErrorHandling } from "@/shared/http/route-handler";

/**
 * Verificação de saúde da aplicação. Não acessa o banco, para indicar
 * apenas que o processo está respondendo. Não expõe versão nem configuração.
 */
export const GET = withErrorHandling(() => {
  return NextResponse.json({ status: "ok" });
});
