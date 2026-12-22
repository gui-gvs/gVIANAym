/**
 * Procedimento operacional da biblioteca central (REQUISITOS §8.1 e §21).
 * Carrega os exercícios de `dados/biblioteca-central.json`. Não há rota pública.
 *
 * Uso: npm run ops:biblioteca-central
 * É idempotente: exercícios com o mesmo nome já existentes são mantidos.
 * O conteúdo é demonstrativo (isDemo = true); substitua-o por conteúdo
 * revisado antes de publicar (AGENTS §9).
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getDb } from "@/db/client";
import { exerciseInputSchema } from "@/shared/contracts/exercises";
import { addCentralExercise, centralExerciseNames } from "@/modules/exercises/service";

async function main(): Promise<void> {
  const raw = JSON.parse(
    await readFile(join(__dirname, "dados", "biblioteca-central.json"), "utf8"),
  ) as unknown[];
  const db = getDb();

  try {
    const existing = await centralExerciseNames(db);
    let created = 0;
    for (const item of raw) {
      const input = exerciseInputSchema.parse(item);
      if (existing.has(input.name.toLowerCase())) continue;
      await addCentralExercise(db, input, { isDemo: true, now: new Date() });
      created += 1;
    }
    console.log(
      `Biblioteca central: ${created} exercícios criados, ${raw.length - created} já existiam.`,
    );
  } catch (error) {
    console.error(
      `Falha ao carregar a biblioteca: ${error instanceof Error ? error.message : "erro desconhecido"}`,
    );
    process.exitCode = 1;
  } finally {
    await db.$client.end();
  }
}

void main();
