import type { DbOrTx } from "@/db/client";
import { auditEvents } from "@/db/schema";

/**
 * Auditoria (ARQUITETURA §5). Registra ações sensíveis: vínculos, bloqueios,
 * exportações e exclusão de conta. Sem dados pessoais: só identificadores e
 * códigos de ação. Falha ao gravar a auditoria não deve ocultar o erro original;
 * por isso é chamada dentro da mesma transação da operação quando possível.
 */

export type AuditAction =
  | "connection.created"
  | "connection.confirmed"
  | "relationship.ended"
  | "student.blocked"
  | "student.unblocked"
  | "export.generated"
  | "review.removed"
  | "note.archived"
  | "account.deletion_requested"
  | "account.deletion_cancelled";

export interface AuditInput {
  actorId: string | null;
  action: AuditAction;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}

export async function recordAudit(db: DbOrTx, event: AuditInput, now: Date): Promise<void> {
  await db.insert(auditEvents).values({
    actorId: event.actorId,
    action: event.action,
    targetType: event.targetType,
    targetId: event.targetId ?? null,
    metadata: event.metadata ?? {},
    createdAt: now,
  });
}
