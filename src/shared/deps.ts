import { getDb, type Database } from "@/db/client";
import { getServerEnv } from "@/shared/config/env";
import { systemClock, type Clock } from "@/shared/time/clock";
import { createMailerFromEnv, type Mailer } from "@/shared/email/mailer";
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
}

let current: AppDeps | undefined;

/** Dependências da aplicação em execução, montadas a partir do ambiente no primeiro uso. */
export function getAppDeps(): AppDeps {
  if (!current) {
    const env = getServerEnv();
    current = {
      db: getDb(),
      mailer: createMailerFromEnv(env),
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
