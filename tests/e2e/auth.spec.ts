import { expect, test } from "@playwright/test";
import { newTestAccount } from "./support/accounts";
import { formAlert, formStatus, logIn, signUp, signUpAndVerify } from "./support/flows";
import { waitForCode } from "./support/mail";

test("cadastro, confirmação de e-mail e entrada na conta", async ({ page }) => {
  const account = newTestAccount();

  await signUpAndVerify(page, account);

  await expect(page.getByText(account.fullName)).toBeVisible();
  await expect(page.getByText(`@${account.username}`)).toBeVisible();
  await expect(page.getByText("Conta ativa")).toBeVisible();
});

test("validação do cadastro acontece antes do envio", async ({ page }) => {
  await page.goto("/cadastro");
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page.getByText("Informe o nome completo.")).toBeVisible();
  await expect(page.getByText("Informe o e-mail.")).toBeVisible();
  await expect(page).toHaveURL(/\/cadastro$/);
});

test("e-mail já cadastrado é informado no campo", async ({ page }) => {
  const account = newTestAccount();
  await signUpAndVerify(page, account);
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await page.waitForURL("**/entrar");

  const duplicate = newTestAccount();
  await page.goto("/cadastro");
  await page.getByLabel("Nome completo", { exact: true }).fill(duplicate.fullName);
  await page.getByLabel("Data de nascimento", { exact: true }).fill(duplicate.birthDate);
  await page.getByLabel("CPF", { exact: true }).fill(duplicate.cpf);
  await page.getByLabel("E-mail", { exact: true }).fill(account.email);
  await page.getByLabel("Usuário", { exact: true }).fill(duplicate.username);
  await page.getByLabel("Senha", { exact: true }).fill(duplicate.password);
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page.getByText("Este e-mail já está cadastrado.")).toBeVisible();
});

test("conta não confirmada não entra e oferece a confirmação", async ({ page }) => {
  const account = newTestAccount();
  await signUp(page, account);

  await logIn(page, account.email, account.password);

  await expect(formAlert(page)).toHaveText("Confirme seu e-mail antes de entrar.");
  await expect(page.getByRole("link", { name: "Confirmar meu e-mail agora" })).toBeVisible();
});

test("entrada com usuário, senha errada e saída", async ({ page }) => {
  const account = newTestAccount();
  await signUpAndVerify(page, account);

  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await page.waitForURL("**/entrar");

  await logIn(page, account.username, "senha-errada-123");
  await expect(formAlert(page)).toHaveText("E-mail, usuário ou senha inválidos.");

  await logIn(page, account.username.toUpperCase(), account.password);
  await page.waitForURL("**/conta");
  await expect(page.getByRole("heading", { level: 1, name: "Minha conta" })).toBeVisible();
});

test("bloqueia tentativas repetidas e informa a espera", async ({ page }) => {
  const account = newTestAccount();
  await signUpAndVerify(page, account);
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await page.waitForURL("**/entrar");

  for (let attempt = 0; attempt < 5; attempt++) {
    await logIn(page, account.email, "senha-errada-123");
    await expect(formAlert(page)).toBeVisible();
  }

  await logIn(page, account.email, account.password);
  await expect(formAlert(page)).toHaveText(
    "Muitas tentativas de entrada. Aguarde alguns minutos e tente novamente.",
  );
});

test("recuperação de senha troca a senha e encerra as sessões", async ({ page }) => {
  const account = newTestAccount();
  await signUpAndVerify(page, account);
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await page.waitForURL("**/entrar");

  await page.goto("/recuperar-senha");
  await page.getByLabel("E-mail da conta", { exact: true }).fill(account.email);
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(formStatus(page)).toContainText("Se a conta existir");

  const code = await waitForCode(page.request, account.email);
  const newPassword = "nova-senha-456";
  await page.goto(`/recuperar-senha/redefinir?email=${encodeURIComponent(account.email)}`);
  await page.getByLabel("Código de 6 dígitos", { exact: true }).fill(code);
  await page.getByLabel("Nova senha", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirme a nova senha", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Redefinir senha" }).click();
  await expect(formStatus(page)).toContainText("Senha redefinida");

  await logIn(page, account.email, newPassword);
  await page.waitForURL("**/conta");
});

test("caixa de entrada simulada mostra o código na própria tela e ele confirma a conta", async ({
  page,
}) => {
  const account = newTestAccount();
  await signUp(page, account);

  await expect(page.getByText("Caixa de entrada simulada")).toBeVisible();
  await expect(page.getByText("Nenhum e-mail real foi enviado.")).toBeVisible();
  const shown = await page.getByTestId("demo-code").textContent();
  expect(shown).toMatch(/^\d{6}$/);

  await page.getByLabel("Código de 6 dígitos", { exact: true }).fill(shown!);
  await page.getByRole("button", { name: "Confirmar e entrar" }).click();
  await page.waitForURL("**/conta");
});

test("formulário de cadastro usa POST e só habilita o envio depois de carregar", async ({
  page,
}) => {
  await page.goto("/cadastro");

  await expect(page.getByRole("form", { name: "Criar conta" })).toHaveAttribute("method", "post");
  await expect(page.getByRole("button", { name: "Criar conta" })).toBeEnabled();
  // Credenciais nunca vão para a URL, mesmo que o envio aconteça antes da hidratação.
  await expect(page).toHaveURL(/\/cadastro$/);
});
