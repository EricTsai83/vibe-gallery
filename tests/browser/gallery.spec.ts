import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  page.on("response", (response) => {
    if (
      response.status() >= 400 &&
      response.url().startsWith(new URL(page.url()).origin)
    )
      throw new Error(response.status() + " " + response.url());
  });
  await page.goto("/");
});

test("filter live work, save, and preview samples", async ({
  page,
  isMobile,
}) => {
  await page.getByRole("button", { name: "Preview Noma sample" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Close preview").click();
  await page.getByRole("switch").click();
  await expect(
    page.getByRole("button", { name: "Preview Noma sample" }),
  ).toHaveCount(0);
  if (isMobile)
    await page
      .getByLabel("Category", { exact: true })
      .selectOption("Portfolio");
  else await page.getByRole("button", { name: /Portfolio/ }).click();
  await page.getByRole("searchbox").fill("動畫");
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Save In Motion" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Saved/ }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText("In Motion");
});

test("remember the layout and return focus after closing a preview", async ({
  page,
}) => {
  const list = page.getByRole("button", { name: "List view" });
  await list.click();
  await page.reload();
  await expect(list).toHaveAttribute("aria-pressed", "true");
  const search = page.getByRole("searchbox");
  await page.keyboard.press("Control+k");
  await expect(search).toBeFocused();
  await search.fill("Noma");
  const preview = page.getByRole("button", { name: "Preview Noma sample" });
  await preview.press("Enter");
  await expect(page.getByRole("dialog", { name: "Noma" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toBeFocused();
  await page.getByLabel("Clear search").click();
  await expect(search).toHaveValue("");
  const grid = page.getByRole("button", { name: "Grid view" });
  await grid.click();
  await expect(grid).toHaveAttribute("aria-pressed", "true");
  await expect(list).toHaveAttribute("aria-pressed", "false");
});

test("switch from React to audio to standalone HTML and back", async ({
  page,
  isMobile,
}) => {
  await page.getByRole("link", { name: /In Motion/ }).click();
  await expect(page).toHaveURL(/\/sites\/in-motion\/?$/);
  await expect(page.locator("#pigment")).toBeVisible();
  await page.getByRole("button", { name: "Fantasy" }).click();
  await expect(page.locator("#moon")).toHaveAttribute("data-world", "fantasy");
  const nav = page.getByRole("navigation", { name: "Gallery navigation" });
  if (isMobile) await nav.getByLabel("Show gallery controls").click();
  await nav.getByLabel("Next site: Phase Shift").click();
  await page.getByRole("button", { name: "Orbit" }).click();
  await expect(page.getByLabel("rate", { exact: true })).toHaveValue("76");
  await page.getByLabel("Play sound").click();
  await expect(page.getByLabel("Pause sound")).toBeVisible();
  await nav.getByLabel("Forma", { exact: true }).click();
  const frame = page.frameLocator("iframe");
  await frame.getByRole("button", { name: /Next object/ }).click();
  await expect(frame.locator("#caption")).toContainText("Orbit");
  await frame.getByLabel("Citron").click();
  await expect(frame.getByLabel("Citron")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.reload();
  await expect(frame.locator("canvas")).toBeVisible();
  if (isMobile) await nav.getByLabel("Show gallery controls").click();
  await nav.getByLabel("Back to gallery").click();
  await expect(page.getByRole("searchbox")).toBeVisible();
});

test("compare two interactive pages with reloadable selections", async ({
  page,
}) => {
  await page.getByLabel("Compare sites").click();
  await page.getByLabel("First site").selectOption({ label: "Forma" });
  await expect(page.locator("iframe[title=Forma]")).toBeVisible();
  await page.getByLabel("Swap sides").click();
  await page.reload();
  await expect(page.getByLabel("Second site")).toHaveValue("/sites/forma/");
  await expect(
    page.frameLocator("iframe[title='Phase Shift']").getByLabel("Play sound"),
  ).toBeVisible();
  await expect(
    page
      .frameLocator("iframe[title='Phase Shift']")
      .getByLabel("Gallery navigation"),
  ).toHaveCount(0);
});
