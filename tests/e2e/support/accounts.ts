import { randomUUID } from "node:crypto";

/**
 * Dados de teste gerados a cada uso, para que testes em paralelo não colidam.
 * Existem apenas no banco de testes E2E, que é descartado ao fim da execução.
 */

/** Gera um CPF com dígitos verificadores válidos, usado só nos testes. */
export function testCpf(): string {
  const digits: number[] = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  if (digits.every((digit) => digit === digits[0])) digits[0] = (digits[0]! + 1) % 10;

  for (let position = 9; position <= 10; position++) {
    const sum = digits.reduce((total, digit, index) => total + digit * (position + 1 - index), 0);
    const remainder = (sum * 10) % 11;
    digits.push(remainder === 10 ? 0 : remainder);
  }

  return digits.join("");
}

export interface TestAccount {
  fullName: string;
  birthDate: string;
  cpf: string;
  email: string;
  username: string;
  password: string;
}

export function newTestAccount(): TestAccount {
  const id = randomUUID().replace(/-/g, "").slice(0, 10);

  return {
    fullName: `Aluno Teste ${id}`,
    birthDate: "1995-05-10",
    cpf: testCpf(),
    email: `e2e-${id}@example.com`,
    username: `e2e${id}`,
    password: "senha-forte-123",
  };
}
