import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { relationships } from "@/db/schema";
import { blockStudent } from "@/modules/relationships/service";
import { endRelationship } from "@/modules/relationships/service";
import {
  archiveNote,
  createNote,
  getStudentThread,
  getTrainerThread,
  listMyChats,
  listMyNotes,
  listTrainerChats,
  listTrainerNotesFor,
  sendStudentMessage,
  sendTrainerMessage,
  updateNote,
} from "@/modules/messaging/service";
import { createTestContext, resetDatabase, type TestContext } from "./helpers";
import { link, studentOf, trainerOf } from "./people";

let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
});

afterAll(async () => {
  await ctx.db.$client.end();
});

beforeEach(async () => {
  await resetDatabase(ctx.db);
});

async function expectError(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

async function endLink(
  trainer: { id: string },
  student: { id: string },
  actor: import("@/authorization/actor").Actor,
) {
  const [rel] = await ctx.db
    .select({ id: relationships.id })
    .from(relationships)
    .where(
      and(
        eq(relationships.trainerId, trainer.id),
        eq(relationships.studentId, student.id),
        eq(relationships.status, "active"),
      ),
    );
  if (!rel) throw new Error("vínculo não encontrado");
  await endRelationship(ctx.deps, actor, rel.id);
}

describe("chat (REQUISITOS §15.1)", () => {
  it("troca mensagens de texto nos dois sentidos com histórico", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);

    await sendStudentMessage(ctx.deps, student.actor, trainer.id, "Oi, tudo bem?");
    await sendTrainerMessage(ctx.deps, trainer.actor, student.id, "Tudo ótimo!");

    const fromTrainer = await getTrainerThread(ctx.deps, trainer.actor, student.id);
    expect(fromTrainer.messages.map((m) => [m.body, m.mine])).toEqual([
      ["Oi, tudo bem?", false],
      ["Tudo ótimo!", true],
    ]);
    const fromStudent = await getStudentThread(ctx.deps, student.actor, trainer.id);
    expect(fromStudent.messages[1]?.mine).toBe(false);
    expect(fromStudent.canSend).toBe(true);
    expect((await listTrainerChats(ctx.deps, trainer.actor))[0]?.lastMessagePreview).toBe(
      "Tudo ótimo!",
    );
  });

  it("recusa mensagem vazia no contrato, não aceita envio sem vínculo", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await expectError(sendStudentMessage(ctx.deps, student.actor, trainer.id, "oi"), "NOT_FOUND");
    await expectError(sendTrainerMessage(ctx.deps, trainer.actor, student.id, "oi"), "NOT_FOUND");
  });

  it("bloqueio impede novas mensagens nos dois sentidos, mas preserva o histórico", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await sendStudentMessage(ctx.deps, student.actor, trainer.id, "Antes do bloqueio");

    await blockStudent(ctx.deps, trainer.actor, student.id);

    await expectError(
      sendStudentMessage(ctx.deps, student.actor, trainer.id, "Depois"),
      "FORBIDDEN",
    );
    await expectError(
      sendTrainerMessage(ctx.deps, trainer.actor, student.id, "Depois"),
      "FORBIDDEN",
    );
    const thread = await getTrainerThread(ctx.deps, trainer.actor, student.id);
    expect(thread).toMatchObject({ canSend: false, blocked: true });
    expect(thread.messages).toHaveLength(1);
  });

  it("encerrar o vínculo preserva o histórico do aluno, mas impede novas mensagens e tira o acesso do personal", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await sendStudentMessage(ctx.deps, student.actor, trainer.id, "Última conversa");

    await endLink(trainer, student, student.actor);

    const mine = await getStudentThread(ctx.deps, student.actor, trainer.id);
    expect(mine.messages.map((m) => m.body)).toEqual(["Última conversa"]);
    expect(mine.canSend).toBe(false);
    await expectError(sendStudentMessage(ctx.deps, student.actor, trainer.id, "Nova"), "FORBIDDEN");
    await expectError(sendTrainerMessage(ctx.deps, trainer.actor, student.id, "Nova"), "NOT_FOUND");
    await expectError(getTrainerThread(ctx.deps, trainer.actor, student.id), "NOT_FOUND");
    expect(await listTrainerChats(ctx.deps, trainer.actor)).toEqual([]);
    expect((await listMyChats(ctx.deps, student.actor))[0]).toMatchObject({
      active: false,
      canSend: false,
    });
  });

  it("aluno que nunca teve vínculo com o personal não lê a conversa", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await expectError(getStudentThread(ctx.deps, student.actor, trainer.id), "NOT_FOUND");
  });
});

describe("observações e avisos (REQUISITOS §15.2)", () => {
  it("visibilidade student aparece ao aluno, private não aparece", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);

    await createNote(ctx.deps, trainer.actor, student.id, {
      kind: "notice",
      visibility: "student",
      body: "Troque a carga do supino.",
    });
    await createNote(ctx.deps, trainer.actor, student.id, {
      kind: "observation",
      visibility: "private",
      body: "Lesão antiga no ombro.",
    });

    const mine = await listMyNotes(ctx.deps, student.actor);
    expect(mine.map((n) => n.body)).toEqual(["Troque a carga do supino."]);
    expect(mine[0]?.canEdit).toBe(false);
    expect(
      (await listTrainerNotesFor(ctx.deps, trainer.actor, student.id))
        .map((n) => n.visibility)
        .sort(),
    ).toEqual(["private", "student"]);
  });

  it("o aluno continua vendo a anotação compartilhada depois do encerramento; o personal perde acesso", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await createNote(ctx.deps, trainer.actor, student.id, {
      kind: "observation",
      visibility: "student",
      body: "Hidratação.",
    });

    await endLink(trainer, student, student.actor);

    expect((await listMyNotes(ctx.deps, student.actor)).map((n) => n.body)).toEqual([
      "Hidratação.",
    ]);
    await expectError(listTrainerNotesFor(ctx.deps, trainer.actor, student.id), "NOT_FOUND");
  });

  it("só o autor altera ou arquiva; outro personal não vê a anotação", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const other = await trainerOf(ctx, "outro");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await link(ctx, other, student);
    const note = await createNote(ctx.deps, trainer.actor, student.id, {
      kind: "observation",
      visibility: "private",
      body: "Privada.",
    });

    await expectError(updateNote(ctx.deps, other.actor, note.id, { body: "Trocada" }), "NOT_FOUND");
    expect(await listTrainerNotesFor(ctx.deps, other.actor, student.id)).toEqual([]);

    const changed = await updateNote(ctx.deps, trainer.actor, note.id, { visibility: "student" });
    expect(changed).toMatchObject({ visibility: "student", canEdit: true });
    expect(await listMyNotes(ctx.deps, student.actor)).toHaveLength(1);

    await archiveNote(ctx.deps, trainer.actor, note.id);
    expect(await listTrainerNotesFor(ctx.deps, trainer.actor, student.id)).toEqual([]);
    expect(await listMyNotes(ctx.deps, student.actor)).toEqual([]);
  });
});
