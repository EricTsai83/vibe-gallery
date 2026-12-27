import { expect, test } from "@playwright/test";
import { open } from "../open-site";

test("Kado presents projects and the design journal in Japanese", async ({
  page,
}) => {
  const site = await open(page, "kado");
  await expect(site.locator(".engawa .house")).toBeVisible();
  await expect(site.locator("html")).toHaveAttribute("lang", "ja");
  await expect(site.locator("body")).not.toContainText(/[a-z]/i);
  await site.getByLabel("中庭の家を見る").click();
  const dialog = site.getByRole("dialog");
  await expect(dialog).toContainText("障子");
  await dialog.getByRole("button", { name: /次の作品/ }).click();
  await expect(dialog).toHaveAccessibleName("森の間");
  await dialog.getByRole("button", { name: "閉じる" }).click();
  await site.getByRole("link", { name: "設計日誌" }).click();
  await site.getByRole("button", { name: "模型室の影" }).click();
  await expect(dialog).toHaveAccessibleName("模型室の影");
  await expect(dialog).not.toContainText(/[a-z]/i);
});

test("Kado opens design notes independently and supports keyboard dismissal", async ({
  page,
}) => {
  const site = await open(page, "kado");
  const first = site.getByRole("button", { name: "敷地を読む" });
  const second = site.getByRole("button", { name: "模型で確かめる" });
  const panel = site.locator(".method-panel").first();
  await expect(panel).toHaveCSS("height", "0px");
  await first.click();
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  await second.click();
  await first.press("Space");
  await expect(first).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toHaveCSS("height", "0px");
  await expect(second).toHaveAttribute("aria-expanded", "true");
});

for (const edition of ["print", "shade"]) {
  test(`Kado opens Courtyard House from its ${edition} cover`, async ({
    page,
  }) => {
    await page.goto(`/works/kado/index.html?edition=${edition}`);
    const photo = page.locator(`.${edition} .house`);
    await expect(photo).toBeVisible();
    await photo.evaluate((image: HTMLImageElement) => image.decode());
    await photo.click();
    await expect(page.getByRole("dialog", { name: "中庭の家" })).toBeVisible();
  });
}

test("Kado reserves space for later projects and loads them on approach", async ({
  page,
}) => {
  const site = await open(page, "kado");
  const photo = site.locator("#Studio img");
  await expect(photo).not.toHaveAttribute("src");
  const bounds = await photo.boundingBox();
  expect(bounds!.height).toBeGreaterThan(0);
  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toHaveAttribute("src", "./3.webp");
  await photo.evaluate((image: HTMLImageElement) => image.decode());
  expect((await photo.boundingBox())!.height).toBeCloseTo(bounds!.height);
});
