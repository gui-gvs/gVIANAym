/**
 * Logger estruturado e restrito.
 * O contexto aceita apenas identificadores técnicos (evento e código).
 * Não aceita objetos livres, para impedir que dados pessoais, CPF,
 * senhas ou conteúdo de mensagens sejam registrados (AGENTS §7, segurança).
 */

export interface LogContext {
  event: string;
  code?: string;
  /**
   * Diagnóstico técnico seguro: nomes de variáveis de ambiente ou códigos de erro
   * (SQLSTATE, código de rede). Nunca mensagens de erro, que podem conter SQL ou dados.
   */
  detail?: string;
}

type Level = "info" | "warn" | "error";

function write(level: Level, context: LogContext): void {
  const line = JSON.stringify({ level, time: new Date().toISOString(), ...context });

  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger = {
  info: (context: LogContext) => write("info", context),
  warn: (context: LogContext) => write("warn", context),
  error: (context: LogContext) => write("error", context),
};
