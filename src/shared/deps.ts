import { getDb, type Database } from "@/db/client";
import { getServerEnv } from "@/shared/config/env";
import { systemClock, type Clock } from "@/shared/time/clock";
import { createMailerFromEnv, type Mailer } from "@/shared/email/mailer";
import { resolveMailTransport } from "@/shared/config/env";
import { deriveSecurityKeys, type SecurityKeys } from "@/shared/security/keys";

/**
 * Dependências externas dos serviços: banco, e-mail, chaves, relógio e
 * duração da sessão. Serviços recebem isso por parâmetro, o que permite
 * testá-los com banco real e relógio controlado.
 */
export interface AppDeps {
  db: Database;
  mailer: Mailer;
  keys: SecurityKeys;
  clock: Clock;
  sessionTtlDays: number;
  /** Verdadeiro só no modo demo: habilita a caixa de entrada simulada (ADR-0014). */
  demoMailbox: boolean;
}

let current: AppDeps | undefined;

/** Dependências da aplicação em execução, montadas a partir do ambiente no primeiro uso. */
export function getAppDeps(): AppDeps {
  if (!current) {
    const env = getServerEnv();
    const db = getDb();
    current = {
      db,
      mailer: createMailerFromEnv(env, db),
      demoMailbox: resolveMailTransport(env) === "demo",
      keys: deriveSecurityKeys(env.APP_SECRET),
      clock: systemClock,
      sessionTtlDays: env.SESSION_TTL_DAYS,
    };
  }

  return current;
}

/** Substitui as dependências (testes). Passe `undefined` para restaurar o padrão. */
export function setAppDeps(deps: AppDeps | undefined): void {
  current = deps;
}
