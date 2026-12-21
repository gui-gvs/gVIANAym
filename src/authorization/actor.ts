import { AppError } from "@/shared/errors/app-error";

/**
 * Quem está executando uma operação. Serviços recebem o `Actor` já
 * identificado pela autenticação e chamam a autorização antes de agir
 * (ARQUITETURA.md §4.2).
 *
 * Políticas por recurso (`podeVerAluno`, `podeEditarTreino`, ...) serão
 * adicionadas em `src/authorization/` nas próximas etapas, com testes
 * de matriz de permissões.
 */
export type Actor = { kind: "anonymous" } | { kind: "user"; userId: string; sessionId?: string };

export type AuthenticatedActor = Extract<Actor, { kind: "user" }>;

export function requireAuthenticated(actor: Actor): AuthenticatedActor {
  if (actor.kind !== "user") {
    throw new AppError("UNAUTHENTICATED", "Autenticação necessária.");
  }

  return actor;
}
