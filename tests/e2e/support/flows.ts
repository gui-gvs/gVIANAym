import { expect, type Page } from "@playwright/test";
import { waitForCode } from "./mail";
import type { TestAccount } from "./accounts";

/** Cadastro pela interface, confirmação com o código da caixa de saída. Termina em /conta. */
export async function signUpAndVerify(page: Page, account: TestAccount): Promise<void> {
  await signUp(page, account);
  const code = await waitForCode(page.request, account.email);
  await page.getByLabel("Código de 6 dígitos", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Confirmar e entrar" }).click();
  await page.waitForURL("**/conta");
  await expect(page.getByRole("heading", { level: 1, name: "Minha conta" })).toBeVisible();
}

export async function signUp(page: Page, account: TestAccount): Promise<void> {
  await page.goto("/cadastro");
  await page.getByLabel("Nome completo", { exact: true }).fill(account.fullName);
  await page.getByLabel("Data de nascimento", { exact: true }).fill(account.birthDate);
  await page.getByLabel("CPF", { exact: true }).fill(account.cpf);
  await page.getByLabel("E-mail", { exact: true }).fill(account.email);
  await page.getByLabel("Usuário", { exact: true }).fill(account.username);
  await page.getByLabel("Senha", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL("**/verificar-email**");
}

/** Entrada pela tela de login. */
export async function logIn(page: Page, identifier: string, password: string): Promise<void> {
  await page.goto("/entrar");
  await page.getByLabel("E-mail ou usuário", { exact: true }).fill(identifier);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

/** Alerta de erro do formulário. Exclui o anunciador de rota do Next (também role="alert"). */
export function formAlert(page: Page) {
  return page.locator('p[role="alert"]');
}

/** Mensagem de sucesso do formulário. Exclui o indicador de compilação do Next dev (também role="status"). */
export function formStatus(page: Page) {
  return page.locator('p[role="status"]');
}
