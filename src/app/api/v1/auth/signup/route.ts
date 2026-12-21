import { NextResponse } from "next/server";
import { signupSchema } from "@/shared/contracts/account";
import { readValidJson } from "@/shared/http/json";
import { withErrorHandling } from "@/shared/http/route-handler";
import { getAppDeps } from "@/shared/deps";
import { signUp } from "@/modules/auth/service";

/** Cria a conta (cliente, sem e-mail verificado) e envia o código de confirmação. */
export const POST = withErrorHandling(async (request: Request) => {
  const input = await readValidJson(request, signupSchema);
  const result = await signUp(getAppDeps(), input);

  return NextResponse.json(
    { email: result.email, message: "Enviamos um código de 6 dígitos para o seu e-mail." },
    { status: 201 },
  );
});
