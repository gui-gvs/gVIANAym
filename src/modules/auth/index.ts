/**
 * Módulo "Autenticação" — implementado na Etapa 1 (ARQUITETURA.md §11 e PROGRESSO.md §8).
 * Cadastro, confirmação de e-mail, entrada com limite de tentativas (ADR-0013),
 * recuperação de senha e sessões. Interface em src/app (cadastro, entrar, verificar-email,
 * recuperar-senha) e API em src/app/api/v1/auth.
 */
export const authModule = {
  id: "auth",
  label: "Autenticação",
  stage: 1,
  status: "implemented",
} as const;
