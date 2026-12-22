import { expect, test } from "@playwright/test";
import { newTestAccount } from "./support/accounts";
import { signUpAndVerify } from "./support/flows";

test.describe("produto: navegação, início e evolução", () => {
  test("visitante é levado ao login ao abrir a área do aluno", async ({ page }) => {
    await page.goto("/aluno/evolucao");
    await page.waitForURL("**/entrar**");
    await expect(page.getByLabel("E-mail ou usuário", { exact: true })).toBeVisible();
  });

  test("cabeçalhos de segurança estão presentes", async ({ request }) => {
    const response = await request.get("/entrar");
    expect(response.headers()["x-frame-options"]).toBe("DENY");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("aluno vê o início com navegação e registra uma medida", async ({ page }) => {
    const account = newTestAccount();
    await signUpAndVerify(page, account);

    await page.goto("/aluno");
    await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Evolução" }),
    ).toBeVisible();

    await page.goto("/aluno/evolucao");
    await page.getByLabel("Peso (kg)", { exact: true }).fill("80.5");
    await page.getByRole("button", { name: "Registrar" }).click();
    await expect(page.getByText("80.5 kg")).toBeVisible();
  });

  test("exportação CSV do aluno traz o cabeçalho em português", async ({ page }) => {
    const account = newTestAccount();
    await signUpAndVerify(page, account);

    const response = await page.request.get("/api/v1/me/export/measurements");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/csv");
    expect(await response.text()).toContain("Peso (kg)");
  });
});
