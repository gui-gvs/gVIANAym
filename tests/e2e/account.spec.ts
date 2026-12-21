import { expect, test } from "@playwright/test";
import { newTestAccount } from "./support/accounts";
import { formAlert, formStatus, logIn, signUpAndVerify } from "./support/flows";
import { waitForCode } from "./support/mail";

test("perfil: altera nome e preferências, CPF não é editável", async ({ page }) => {
  const account = newTestAccount();
  await signUpAndVerify(page, account);
  const form = page.getByRole("form", { name: "Editar perfil" });

  await expect(page.getByText(/CPF: \*\*\*\.\*\*\*\.\*\*\*-/)).toBeVisible();
  await form.getByLabel("Nome completo", { exact: true }).fill("Aluna Renomeada");
  await form.getByLabel("Texto maior").check();
  await form.getByRole("button", { name: "Salvar perfil" }).click();

  await expect(formStatus(page)).toHaveText("Perfil salvo.");
  await expect(page.getByText("Aluna Renomeada")).toBeVisible();
});

test("senha: troca exige a senha atual e a nova funciona no próximo login", async ({ page }) => {
  const account = newTestAccount();
  await signUpAndVerify(page, account);
  const form = page.getByRole("form", { name: "Alterar senha" });

  await form.getByLabel("Senha atual", { exact: true }).fill("senha-errada-123");
  await form.getByLabel("Nova senha", { exact: true }).fill("nova-senha-789");
  await form.getByRole("button", { name: "Alterar senha" }).click();
  await expect(formAlert(page)).toHaveText("A senha atual está incorreta.");

  await form.getByLabel("Senha atual", { exact: true }).fill(account.password);
  await form.getByRole("button", { name: "Alterar senha" }).click();
  await expect(formStatus(page)).toContainText("Senha alterada.");

  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await page.waitForURL("**/entrar");
  await logIn(page, account.username, "nova-senha-789");
  await page.waitForURL("**/conta");
});

test("e-mail: troca só após confirmar o código enviado ao novo endereço", async ({ page }) => {
  const account = newTestAccount();
  await signUpAndVerify(page, account);
  const newEmail = `novo-${account.username}@example.com`;

  const request = page.getByRole("form", { name: "Solicitar troca de e-mail" });
  await request.getByLabel("Novo e-mail", { exact: true }).fill(newEmail);
  await request.getByLabel("Senha atual", { exact: true }).fill(account.password);
  await request.getByRole("button", { name: "Enviar código" }).click();

  const code = await waitForCode(page.request, newEmail);
  const confirm = page.getByRole("form", { name: "Confirmar novo e-mail" });
  await confirm.getByLabel("Código", { exact: true }).fill(code);
  await confirm.getByRole("button", { name: "Confirmar novo e-mail" }).click();

  await expect(formStatus(page)).toHaveText("E-mail alterado.");
  await expect(page.getByText(`E-mail: ${newEmail}`)).toBeVisible();
});

test("exclusão: pedido desativa a conta e pode ser cancelado no prazo", async ({ page }) => {
  const account = newTestAccount();
  await signUpAndVerify(page, account);
  const form = page.getByRole("form", { name: "Pedir exclusão da conta" });

  await form.getByLabel("Senha atual", { exact: true }).fill(account.password);
  await form.getByRole("button", { name: "Pedir exclusão da conta" }).click();

  await expect(page.getByText("Exclusão pendente")).toBeVisible();
  await expect(page.getByText(/Sua conta está desativada para exclusão/)).toBeVisible();

  await page.getByRole("button", { name: "Cancelar exclusão" }).click();
  await expect(formStatus(page)).toContainText("Exclusão cancelada.");
  await expect(page.getByText("Conta ativa")).toBeVisible();
});

test("sessões: a sessão atual aparece e pode ser encerrada", async ({ page }) => {
  const account = newTestAccount();
  await signUpAndVerify(page, account);

  await expect(page.getByText("Esta sessão")).toBeVisible();
  await page.getByRole("button", { name: "Sair deste dispositivo" }).click();
  await page.waitForURL("**/entrar");
});
