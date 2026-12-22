import type { Actor } from "@/authorization/actor";
import { recordAudit } from "@/modules/audit/service";
import { requireAuthenticated } from "@/authorization/actor";
import {
  assertTrainerCanAccessStudent,
  isBlockedBy,
  requireTrainer,
} from "@/authorization/policies";
import type { DbOrTx } from "@/db/client";
import type { AppDeps } from "@/shared/deps";
import type {
  ChatSummaryView,
  MessageView,
  NoteInput,
  NoteUpdateInput,
  NoteView,
} from "@/shared/contracts/messaging";
import { AppError } from "@/shared/errors/app-error";
import {
  findActiveRelationship,
  findUserPublicName,
  hasEverBeenLinked,
  listActiveRelationshipsOfTrainer,
} from "@/modules/relationships/repository";
import {
  findNote,
  insertMessage,
  insertNote,
  lastMessagesByPair,
  listNotesForStudent,
  listThreadMessages,
  listTrainerNotes,
  listTrainersEverLinked,
  updateNoteRow,
  type MessageRecord,
  type NoteRecord,
} from "@/modules/messaging/repository";

/**
 * Chat e observações (REQUISITOS §15, §18).
 *
 * Chat:
 * - Somente texto. Histórico preservado.
 * - Leitura: o personal só com vínculo ativo; o aluno sempre que houve vínculo
 *   com aquele personal (ativo ou encerrado), porque é o histórico dele.
 * - Envio: exige vínculo ativo e ausência de bloqueio. Vínculo encerrado ou
 *   bloqueio impedem novas mensagens, mas não apagam o histórico (ADR-0021).
 *
 * Observações:
 * - Só o personal autor cria, altera e arquiva. Quem não é autor não as vê.
 * - Visibilidade `private`: só o personal. `student`: o aluno também lê, mesmo
 *   depois do encerramento do vínculo, pois é destinada a ele.
 * - Arquivar é lógico (`archivedAt`).
 */

const HISTORY_LIMIT = 200;
const PREVIEW_LENGTH = 80;

interface Pair {
  trainerId: string;
  studentId: string;
}

function toMessageView(row: MessageRecord, viewerId: string): MessageView {
  return {
    id: row.id,
    body: row.body,
    mine: row.senderId === viewerId,
    createdAt: row.createdAt.toISOString(),
  };
}

function preview(body: string): string {
  return body.length > PREVIEW_LENGTH ? `${body.slice(0, PREVIEW_LENGTH)}…` : body;
}

async function nameOf(db: DbOrTx, userId: string): Promise<string | null> {
  return (await findUserPublicName(db, userId))?.fullName ?? null;
}

/** Aluno lê o chat somente se houve vínculo com aquele personal. */
async function assertStudentCanRead(db: DbOrTx, pair: Pair): Promise<void> {
  if (!(await hasEverBeenLinked(db, pair.trainerId, pair.studentId))) {
    throw new AppError("NOT_FOUND", "Conversa não encontrada.");
  }
}

/**
 * Envio: vínculo ativo e sem bloqueio. As mensagens são as mesmas nos dois sentidos.
 */
async function assertCanSend(db: DbOrTx, pair: Pair): Promise<void> {
  if (!(await findActiveRelationship(db, pair.trainerId, pair.studentId))) {
    throw new AppError(
      "FORBIDDEN",
      "O vínculo foi encerrado. O histórico continua disponível, mas não é possível enviar novas mensagens.",
    );
  }
  if (await isBlockedBy(db, pair.trainerId, pair.studentId)) {
    throw new AppError(
      "FORBIDDEN",
      "Não é possível enviar mensagens: o personal bloqueou este aluno.",
    );
  }
}

async function canSendNow(
  db: DbOrTx,
  pair: Pair,
): Promise<{ active: boolean; blocked: boolean; canSend: boolean }> {
  const active = (await findActiveRelationship(db, pair.trainerId, pair.studentId)) !== undefined;
  const blocked = await isBlockedBy(db, pair.trainerId, pair.studentId);
  return { active, blocked, canSend: active && !blocked };
}

async function threadMessages(db: DbOrTx, pair: Pair, viewerId: string): Promise<MessageView[]> {
  const rows = await listThreadMessages(db, pair.trainerId, pair.studentId, HISTORY_LIMIT);
  return rows.map((row) => toMessageView(row, viewerId));
}

/** Conversas do aluno: uma por personal com quem ele já teve vínculo. */
export async function listMyChats(deps: AppDeps, actor: Actor): Promise<ChatSummaryView[]> {
  const ator = requireAuthenticated(actor);
  const db = deps.db;
  const trainers = await listTrainersEverLinked(db, ator.userId);
  const pairs = trainers.map((t) => ({ trainerId: t.trainerId, studentId: ator.userId }));
  const last = await lastMessagesByPair(db, pairs);

  return Promise.all(
    pairs.map(async (pair) => {
      const state = await canSendNow(db, pair);
      const lastRow = last.get(`${pair.trainerId}:${pair.studentId}`);
      return {
        trainerId: pair.trainerId,
        trainerName: await nameOf(db, pair.trainerId),
        studentId: pair.studentId,
        studentName: await nameOf(db, pair.studentId),
        active: state.active,
        blocked: state.blocked,
        canSend: state.canSend,
        lastMessageAt: lastRow ? lastRow.createdAt.toISOString() : null,
        lastMessagePreview: lastRow ? preview(lastRow.body) : null,
      };
    }),
  );
}

/** Conversas do personal: uma por aluno com vínculo ativo. */
export async function listTrainerChats(deps: AppDeps, actor: Actor): Promise<ChatSummaryView[]> {
  const ator = await requireTrainer(deps.db, actor);
  const db = deps.db;
  const rows = await listActiveRelationshipsOfTrainer(db, ator.userId);
  const pairs = rows.map((r) => ({ trainerId: ator.userId, studentId: r.studentId }));
  const last = await lastMessagesByPair(db, pairs);

  return Promise.all(
    pairs.map(async (pair) => {
      const state = await canSendNow(db, pair);
      const lastRow = last.get(`${pair.trainerId}:${pair.studentId}`);
      return {
        trainerId: pair.trainerId,
        trainerName: await nameOf(db, pair.trainerId),
        studentId: pair.studentId,
        studentName: await nameOf(db, pair.studentId),
        active: state.active,
        blocked: state.blocked,
        canSend: state.canSend,
        lastMessageAt: lastRow ? lastRow.createdAt.toISOString() : null,
        lastMessagePreview: lastRow ? preview(lastRow.body) : null,
      };
    }),
  );
}

/** Histórico do aluno com um personal. */
export async function getStudentThread(
  deps: AppDeps,
  actor: Actor,
  trainerId: string,
): Promise<{ messages: MessageView[]; canSend: boolean }> {
  const ator = requireAuthenticated(actor);
  const pair = { trainerId, studentId: ator.userId };
  await assertStudentCanRead(deps.db, pair);
  return {
    messages: await threadMessages(deps.db, pair, ator.userId),
    canSend: (await canSendNow(deps.db, pair)).canSend,
  };
}

/** Envia mensagem do aluno ao personal. */
export async function sendStudentMessage(
  deps: AppDeps,
  actor: Actor,
  trainerId: string,
  body: string,
): Promise<MessageView> {
  const ator = requireAuthenticated(actor);
  const pair = { trainerId, studentId: ator.userId };
  await assertStudentCanRead(deps.db, pair);
  await assertCanSend(deps.db, pair);
  const row = await insertMessage(deps.db, {
    trainerId,
    studentId: ator.userId,
    senderId: ator.userId,
    body,
  });
  return toMessageView(row, ator.userId);
}

/** Histórico do personal com um aluno; exige vínculo ativo. */
export async function getTrainerThread(
  deps: AppDeps,
  actor: Actor,
  studentId: string,
): Promise<{ messages: MessageView[]; canSend: boolean; active: boolean; blocked: boolean }> {
  const ator = await requireTrainer(deps.db, actor);
  await assertTrainerCanAccessStudent(deps.db, ator.userId, studentId);
  const pair = { trainerId: ator.userId, studentId };
  const state = await canSendNow(deps.db, pair);
  return {
    messages: await threadMessages(deps.db, pair, ator.userId),
    canSend: state.canSend,
    active: state.active,
    blocked: state.blocked,
  };
}

/** Envia mensagem do personal ao aluno. */
export async function sendTrainerMessage(
  deps: AppDeps,
  actor: Actor,
  studentId: string,
  body: string,
): Promise<MessageView> {
  const ator = await requireTrainer(deps.db, actor);
  await assertTrainerCanAccessStudent(deps.db, ator.userId, studentId);
  const pair = { trainerId: ator.userId, studentId };
  await assertCanSend(deps.db, pair);
  const row = await insertMessage(deps.db, {
    trainerId: ator.userId,
    studentId,
    senderId: ator.userId,
    body,
  });
  return toMessageView(row, ator.userId);
}

function toNoteView(row: NoteRecord, viewerId: string): NoteView {
  return {
    id: row.id,
    trainerId: row.trainerId,
    kind: row.kind,
    visibility: row.visibility,
    body: row.body,
    canEdit: row.trainerId === viewerId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Anotações do personal sobre um aluno com vínculo ativo (somente as dele). */
export async function listTrainerNotesFor(
  deps: AppDeps,
  actor: Actor,
  studentId: string,
): Promise<NoteView[]> {
  const ator = await requireTrainer(deps.db, actor);
  await assertTrainerCanAccessStudent(deps.db, ator.userId, studentId);
  const rows = await listTrainerNotes(deps.db, ator.userId, studentId);
  return rows.map((row) => toNoteView(row, ator.userId));
}

/** Cria observação ou aviso para o aluno com vínculo ativo. */
export async function createNote(
  deps: AppDeps,
  actor: Actor,
  studentId: string,
  input: NoteInput,
): Promise<NoteView> {
  const ator = await requireTrainer(deps.db, actor);
  await assertTrainerCanAccessStudent(deps.db, ator.userId, studentId);
  const now = deps.clock();
  const row = await insertNote(deps.db, {
    trainerId: ator.userId,
    studentId,
    kind: input.kind,
    visibility: input.visibility,
    body: input.body,
    createdAt: now,
    updatedAt: now,
  });
  return toNoteView(row, ator.userId);
}

/** Carrega uma anotação ativa do autor; quem não é autor não a vê (NOT_FOUND). */
async function loadAuthoredNote(
  db: DbOrTx,
  trainerId: string,
  noteId: string,
): Promise<NoteRecord> {
  const row = await findNote(db, noteId);
  if (!row || row.trainerId !== trainerId || row.archivedAt !== null) {
    throw new AppError("NOT_FOUND", "Anotação não encontrada.");
  }
  await assertTrainerCanAccessStudent(db, trainerId, row.studentId);
  return row;
}

/** Altera uma anotação do próprio personal, com vínculo ativo. */
export async function updateNote(
  deps: AppDeps,
  actor: Actor,
  noteId: string,
  input: NoteUpdateInput,
): Promise<NoteView> {
  const ator = await requireTrainer(deps.db, actor);
  await loadAuthoredNote(deps.db, ator.userId, noteId);
  const row = await updateNoteRow(deps.db, noteId, { ...input, updatedAt: deps.clock() });
  return toNoteView(row, ator.userId);
}

/** Arquiva (remoção lógica) uma anotação do próprio personal. */
export async function archiveNote(deps: AppDeps, actor: Actor, noteId: string): Promise<void> {
  const ator = await requireTrainer(deps.db, actor);
  await loadAuthoredNote(deps.db, ator.userId, noteId);
  await updateNoteRow(deps.db, noteId, { archivedAt: deps.clock(), updatedAt: deps.clock() });
  await recordAudit(
    deps.db,
    { actorId: ator.userId, action: "note.archived", targetType: "note", targetId: noteId },
    deps.clock(),
  );
}

/**
 * Anotações destinadas ao aluno (visibilidade `student`) de qualquer personal
 * com quem ele teve vínculo. Continuam disponíveis depois do encerramento.
 */
export async function listMyNotes(deps: AppDeps, actor: Actor): Promise<NoteView[]> {
  const ator = requireAuthenticated(actor);
  const trainers = await listTrainersEverLinked(deps.db, ator.userId);
  const rows = await listNotesForStudent(
    deps.db,
    ator.userId,
    trainers.map((t) => t.trainerId),
  );
  return rows.map((row) => toNoteView(row, ator.userId));
}
