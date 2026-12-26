import { expect, test } from "@playwright/test";

test("search keeps input typed before hydration", async ({ page }) => {
  const scripts = Promise.withResolvers<void>();
  await page.route("**/*.js", async (route) => {
    await scripts.promise;
    await route.continue();
  });
  const search = page.getByRole("searchbox");
  try {
    await page.goto("/", { waitUntil: "commit" });
    await search.fill("vitest");
  } finally {
    scripts.resolve();
  }
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("Phase Shift");
  await expect(search).toHaveValue("vitest");
  await page.getByLabel("Clear search").click();
  await expect(search).toHaveValue("");
  await expect(page.getByRole("link", { name: /Between Worlds/ })).toBeVisible();
});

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
  expect(resources()).toContainEqual(
    expect.stringMatching(/^\/works\/forma\/assets\/[^/]+\.js$/),
  );
  expect(
    resources().every((path) => /^\/(sites|works)\/forma\//.test(path)),
  ).toBe(true);
});
