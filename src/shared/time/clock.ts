/**
 * Relógio injetável. Regras que dependem de data (expiração de código,
 * janela de exclusão, transição de status) recebem um `Clock`, o que
 * permite testá-las sem depender do horário real.
 *
 * Regra de projeto (ARQUITETURA.md, D-007): instantes são armazenados em UTC.
 * O fuso de exibição ainda é pendente e não é tratado aqui.
 */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();
