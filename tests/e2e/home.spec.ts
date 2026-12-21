import { expect, test } from "@playwright/test";

test("página inicial exibe a identidade do produto e a etapa atual", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("gVIANAym");
  await expect(page.getByRole("heading", { level: 1, name: "gVIANAym" })).toBeVisible();
  await expect(page.getByText("Etapa 1")).toBeVisible();
  await expect(page.getByRole("link", { name: "Criar conta" })).toBeVisible();
});

test("rota de saúde responde 200 com status ok", async ({ request }) => {
  const response = await request.get("/api/v1/health");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
