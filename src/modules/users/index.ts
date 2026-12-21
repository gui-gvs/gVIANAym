/**
 * Módulo "Usuários e perfis" — implementado na Etapa 1 (ARQUITETURA.md §11 e PROGRESSO.md §8).
 * Perfil, senha, troca de e-mail e pedido de exclusão com prazo de recuperação
 * (exclusão física ainda não executada). Interface em src/app/conta e API em
 * src/app/api/v1/users e src/app/api/v1/sessions.
 */
export const usersModule = {
  id: "users",
  label: "Usuários e perfis",
  stage: 1,
  status: "implemented",
} as const;
