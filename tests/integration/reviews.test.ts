import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { relationships, reviews } from "@/db/schema";
import { reviewInputSchema } from "@/shared/contracts/reviews";
import { endRelationship } from "@/modules/relationships/service";
import {
  createReview,
  getTrainerReviews,
  removeReview,
  replyToReview,
  updateReview,
} from "@/modules/reviews/service";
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

describe("avaliações de personais (REQUISITOS §16)", () => {
  it("aluno com vínculo ativo avalia; resumo e iniciais aparecem no perfil público", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);

    const before = await getTrainerReviews(ctx.deps, student.actor, trainer.id);
    expect(before).toMatchObject({ canReview: true, summary: { average: null, count: 0 } });

    const review = await createReview(ctx.deps, student.actor, trainer.id, {
      rating: 5,
      comment: "Ótimo acompanhamento.",
    });
    expect(review).toMatchObject({ rating: 5, mine: true, reviewerInitials: "U. A.", reply: null });

    const view = await getTrainerReviews(ctx.deps, trainer.actor, trainer.id);
    expect(view.summary).toEqual({ average: 5, count: 1 });
    expect(view.reviews[0]).toMatchObject({ comment: "Ótimo acompanhamento.", mine: false });
    expect(view.isTrainer).toBe(true);
  });

  it("aluno com vínculo já encerrado também pode avaliar; aluno sem vínculo não", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const former = await studentOf(ctx, "antigo");
    const stranger = await studentOf(ctx, "estranho");
    await link(ctx, trainer, former);
    await endLink(trainer, former, former.actor);

    await createReview(ctx.deps, former.actor, trainer.id, { rating: 4, comment: "Bom trabalho." });
    await expectError(
      createReview(ctx.deps, stranger.actor, trainer.id, { rating: 3, comment: "Sem vínculo." }),
      "FORBIDDEN",
    );
  });

  it("uma avaliação por par: duplicar é CONFLICT; editar é o caminho", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    const review = await createReview(ctx.deps, student.actor, trainer.id, {
      rating: 3,
      comment: "Regular.",
    });

    await expectError(
      createReview(ctx.deps, student.actor, trainer.id, { rating: 5, comment: "De novo" }),
      "CONFLICT",
    );

    const edited = await updateReview(ctx.deps, student.actor, review.id, { rating: 5 });
    expect(edited.rating).toBe(5);
  });

  it("só o autor edita ou remove; remoção esconde a avaliação mas mantém o par ocupado", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    const other = await studentOf(ctx, "outro");
    await link(ctx, trainer, student);
    await link(ctx, trainer, other);
    const review = await createReview(ctx.deps, student.actor, trainer.id, {
      rating: 2,
      comment: "Não gostei.",
    });

    await expectError(updateReview(ctx.deps, other.actor, review.id, { rating: 5 }), "NOT_FOUND");
    await expectError(removeReview(ctx.deps, other.actor, review.id), "NOT_FOUND");

    await removeReview(ctx.deps, student.actor, review.id);
    expect((await getTrainerReviews(ctx.deps, trainer.actor, trainer.id)).reviews).toEqual([]);
    await expectError(
      createReview(ctx.deps, student.actor, trainer.id, { rating: 5, comment: "Volto." }),
      "CONFLICT",
    );
  });

  it("só o personal avaliado responde, e a resposta aparece publicamente", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const other = await trainerOf(ctx, "outro");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    const review = await createReview(ctx.deps, student.actor, trainer.id, {
      rating: 4,
      comment: "Boa aula.",
    });

    await expectError(
      replyToReview(ctx.deps, other.actor, review.id, { body: "Eu respondo." }),
      "NOT_FOUND",
    );
    await expectError(
      replyToReview(ctx.deps, student.actor, review.id, { body: "Eu respondo." }),
      "NOT_FOUND",
    );

    await replyToReview(ctx.deps, trainer.actor, review.id, { body: "Obrigado!" });
    const view = await getTrainerReviews(ctx.deps, student.actor, trainer.id);
    expect(view.reviews[0]?.reply?.body).toBe("Obrigado!");
  });

  it("personal não avalia a si mesmo e o contrato recusa nota fora de 1 a 5", async () => {
    const trainer = await trainerOf(ctx, "treina");
    await expectError(
      createReview(ctx.deps, trainer.actor, trainer.id, { rating: 5, comment: "Eu mesmo." }),
      "FORBIDDEN",
    );
    expect(reviewInputSchema.safeParse({ rating: 0, comment: "x" }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ rating: 4.5, comment: "x" }).success).toBe(false);
  });

  it("a tabela não aceita nota fora do intervalo", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await expect(
      ctx.db
        .insert(reviews)
        .values({ trainerId: trainer.id, studentId: student.id, rating: 9, comment: "x" }),
    ).rejects.toThrow();
  });
});
