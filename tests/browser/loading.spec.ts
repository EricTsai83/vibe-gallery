import { expect, test } from "@playwright/test";

test("the dashboard only loads works when opened", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (request) => {
    requested.push(new URL(request.url()).pathname);
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: /Between Worlds/ })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  const resources = () =>
    requested.filter((path) => /^\/(sites|works|in-motion)\//.test(path));
  expect(resources()).toEqual([]);

  await page.getByRole("link", { name: /Forma/ }).click();
  await expect(page.frameLocator("iframe").locator("canvas")).toBeVisible();
  expect(resources()).toContain("/works/forma/objects.js");
  expect(
    resources().every((path) => /^\/(sites|works)\/forma\//.test(path)),
  ).toBe(true);
});
