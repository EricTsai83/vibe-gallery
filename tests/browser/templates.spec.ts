import { test, expect, type Page } from "@playwright/test";

async function open(page: Page, slug: string) {
  await page.goto("/sites/" + slug + "/");
  const frame = page.frameLocator("iframe");
  await expect(frame.locator("h1")).toBeVisible();
  await expect(frame.locator("body")).not.toContainText("Preview only");
  const width = await frame
    .locator("html")
    .evaluate((el) => el.scrollWidth - innerWidth);
  expect(width).toBeLessThanOrEqual(1);
  return frame;
}

test("old sample bookmarks open the new live templates even with samples hidden", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "vibe-gallery:preferences",
      JSON.stringify({
        saved: ["sample:Noma", "sample:Little Planet"],
        showSamples: false,
      }),
    ),
  );
  await page.reload();
  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await page.getByRole("link", { name: /Noma/ }).click();
  await expect(
    page.frameLocator("iframe").getByRole("heading", { level: 1 }),
  ).toContainText("Quiet");
  await page.getByLabel("Show gallery controls").click();
  await page.getByLabel("Next site: Yuki Mori").click();
  await expect(
    page.frameLocator("iframe").getByRole("heading", { level: 1 }),
  ).toContainText("Yuki");
});

test("Noma filters, persists the bag and checks out locally", async ({
  page,
}) => {
  const site = await open(page, "noma");
  await site
    .getByRole("navigation")
    .getByRole("link", { name: "Shop", exact: true })
    .click();
  await site.getByRole("button", { name: "Seating" }).click();
  await expect(site.getByRole("heading", { level: 3 })).toHaveCount(2);
  await site.getByRole("button", { name: /Moss lounge/ }).click();
  await site.getByText(/Add to bag/).click();
  await site.getByLabel(/Add one Moss/).click();
  await expect(site.getByRole("dialog")).toContainText("$2560");
  await page.reload();
  await site.getByLabel("Shopping bag, 2").click();
  await site.getByLabel(/Remove one/).click();
  await site.getByText("Checkout").click();
  await site.getByText("Confirm demo order").click();
  await expect(site.getByRole("dialog")).toContainText("No order was placed");
});

test("Yuki Mori offers the chosen illustration as a print", async ({
  page,
}) => {
  const site = await open(page, "yuki-mori");
  await site.getByRole("button", { name: /Kite Day/ }).click();
  await site.getByText("Order a print").click();
  await expect(site.getByLabel("Choose print")).toHaveValue("1");
  await site.getByLabel("Choose print").selectOption("2");
  await expect(
    site.getByRole("link", { name: /Request by email/ }),
  ).toHaveAttribute("href", /Bear%20on%20Air/);
});

test("Highland saves a trail and opens the full journal entry", async ({
  page,
}) => {
  const site = await open(page, "highland");
  await site.getByRole("link", { name: "Journeys" }).click();
  await site.getByLabel("Save The lake beyond the pines").click();
  await page.reload();
  await site.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(site.getByRole("article")).toHaveCount(1);
  await site.getByText("The lake beyond the pines").click();
  await expect(site.getByRole("dialog")).toContainText("Bolzano");
});

test("Poppiq searches flavors and filters stockists", async ({ page }) => {
  const site = await open(page, "poppiq");
  await site.getByLabel("Search flavors").click();
  await site.getByRole("searchbox").fill("lime");
  await site.getByRole("dialog").getByText("Lime").click();
  await site.getByText("Set as favorite").click();
  await site.getByText(/Add to bag/).click();
  await expect(site.getByRole("dialog")).toContainText("Lime");
  await site.getByLabel("Close", { exact: true }).click();
  await site.getByText("Find Us", { exact: true }).click();
  await site.getByLabel("City").selectOption("Portland");
  await expect(site.getByRole("dialog")).toContainText("Good Day");
  await expect(site.getByRole("dialog")).not.toContainText("Peach Market");
});

test("Mae Lee filters the portfolio and browses photos with arrow keys", async ({
  page,
}) => {
  const site = await open(page, "mae-lee");
  await site.getByRole("button", { name: "Beauty", exact: true }).click();
  await expect(site.locator("#Portfolio .photo")).toHaveCount(1);
  await site.locator(".photo").click();
  await page.keyboard.press("ArrowRight");
  await expect(site.getByRole("dialog")).toContainText("Still / Moving");
  await page.keyboard.press("Escape");
  await expect(site.getByRole("dialog")).toHaveCount(0);
});

test("Kado switches the studio and project details to Japanese", async ({
  page,
}) => {
  const site = await open(page, "kado");
  await site.getByRole("button", { name: "JP", exact: true }).click();
  await expect(site.locator("html")).toHaveAttribute("lang", "ja");
  await site.getByLabel("中庭の家を見る").click();
  await site.getByText(/次の作品/).click();
  await expect(site.getByRole("dialog")).toContainText("森の間");
});

test("Little Planet follows clues and resets after the last landmark", async ({
  page,
}) => {
  const site = await open(page, "little-planet");
  await site.getByRole("button", { name: "Play", exact: true }).click();
  await site.getByLabel("Cottage").click();
  await expect(site.getByText(/Try another/)).toBeVisible();
  await site.getByText("Show hint").click();
  for (const name of ["Windmill", "Sheep", "Waterfall", "Cottage"])
    await site.getByLabel(name).click();
  await expect(site.getByText("All found!")).toBeVisible();
  await site.getByText("Play again").click();
  await expect(site.getByText("0 / 4")).toBeVisible();
});

test("Crema opens a recipe and adds a print issue", async ({ page }) => {
  const site = await open(page, "crema");
  await site.getByRole("link", { name: "Recipes" }).click();
  await site.getByText("The kitchen moka").click();
  await expect(site.getByRole("dialog")).toContainText("15 g");
  await site.getByLabel("Close", { exact: true }).click();
  await site.getByText("Add to bag · $22").click();
  await expect(site.getByRole("dialog")).toContainText("Crema No. 14");
});
