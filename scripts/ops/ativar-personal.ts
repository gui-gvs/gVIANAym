/**
 * Procedimento operacional: ativa uma conta como personal habilitado.
 *
 * Uso (na máquina ou servidor com acesso ao banco):
 *   npm run ops:ativar-personal -- <e-mail da conta>
 *
 * A conta precisa existir e ter o e-mail confirmado. O comando é idempotente.
 * O e-mail é usado só para localizar a conta; a saída não repete senhas nem segredos.
 */
import { getDb } from "@/db/client";
import { activateTrainer } from "@/modules/trainers/service";

async function main(): Promise<void> {
  const email = process.argv[2];

  if (!email || !email.includes("@")) {
    console.error("Uso: npm run ops:ativar-personal -- <e-mail da conta>");
    process.exitCode = 2;
    return;
  }

  const db = getDb();
  try {
    const result = await activateTrainer(db, { email }, new Date());
    console.log(
      result.alreadyActive
        ? `Conta ${result.username} já era personal habilitado. Nada foi alterado.`
        : `Conta ${result.username} habilitada como personal.`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro desconhecido.";
    console.error(`Não foi possível ativar: ${message}`);
    process.exitCode = 1;
  } finally {
    await db.$client.end();
  }
}

void main();
