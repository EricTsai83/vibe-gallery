import { expect, test } from "@playwright/test";
import { open } from "../open-site";

test("Tavola fits the whole opening scene and time controls in one viewport", async ({
  page,
}, testInfo) => {
  const sizes =
    testInfo.project.name === "mobile"
      ? [
          [390, 844],
          [320, 568],
          [844, 390],
        ]
      : [
          [1860, 999],
          [1440, 900],
          [1024, 768],
          [768, 1024],
        ];
  const site = await open(page, "tavola");
  const visit = site.locator(".visit");
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        visit.evaluate((bar) => {
          const bounds = bar.getBoundingClientRect();
          return Math.abs(bounds.bottom - innerHeight);
        }),
      )
      .toBeLessThan(1);
    await expect(visit).toBeInViewport({ ratio: 0.99 });
    await expect(site.getByRole("button", { name: "Evening" })).toBeInViewport({
      ratio: 0.99,
    });
    await expect(
      site.getByRole("button", { name: "View menu" }),
    ).toBeInViewport({ ratio: 0.99 });
  }
});

test("Tavola changes the trattoria scene and menu pairing by time of day", async ({
  page,
}) => {
  const site = await open(page, "tavola");
  const trigger = site.getByRole("button", { name: "View menu" });
  const menu = site.getByRole("dialog", { name: "Trattoria menu" });
  for (const [time, pairing] of [
    ["Morning", "Cornetto al burro & cappuccino"],
    ["Afternoon", "Cacio e pepe & a glass of Frascati"],
    ["Evening", "Saltimbocca alla romana & Chianti"],
  ]) {
    const option = site.getByRole("button", { name: time, exact: true });
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await expect(site.locator("h1")).toContainText(time + "s in Rome");
    await expect(site.locator('.street[aria-hidden="false"]')).toHaveAttribute(
      "src",
      "./" + time.toLowerCase() + ".webp",
    );
    await trigger.click();
    await expect(menu).toContainText(pairing);
    await menu.getByRole("button", { name: "Close" }).click();
    await expect(menu).toHaveCount(0);
  }
});

test("Tavola opens a recipe and adds a cookbook", async ({ page }) => {
  const site = await open(page, "tavola");
  await site.getByRole("link", { name: "Recipes" }).click();
  await site.getByText("Cacio e pepe").click();
  await expect(site.getByRole("dialog")).toContainText(
    "80 g of Pecorino Romano",
  );
  await site.getByLabel("Close", { exact: true }).click();
  await site.getByText("Add to bag · €22").click();
  await expect(site.getByRole("dialog")).toContainText("Tavola cookbook");
});

test("Tavola keeps the story and product illustrations in the dialogs", async ({
  page,
}) => {
  const site = await open(page, "tavola");
  const dialog = site.getByRole("dialog");
  await site.getByRole("button", { name: "Search stories" }).click();
  const search = dialog.getByRole("searchbox");
  await expect(search).toBeFocused();
  await search.fill("no-such-recipe");
  await expect(dialog.getByRole("status")).toHaveText("No matching stories.");
  await search.fill("  LEMON Ricotta  ");
  const result = dialog.getByRole("button", { name: /Lemon ricotta cake/ });
  const illustration = await result.locator("img").getAttribute("src");
  await result.click();
  await expect(dialog.locator("img")).toHaveAttribute("src", illustration!);
  await dialog.getByRole("button", { name: "Next story" }).click();
  await expect(dialog).toContainText("Market mornings");
  await dialog.getByLabel("Close", { exact: true }).click();

  const plate = site.getByRole("article").filter({ hasText: "Pasta plate" });
  await plate.scrollIntoViewIfNeeded();
  await expect(plate.locator("img")).toHaveAttribute(
    "src",
    "./pasta-plate.webp",
  );
  await plate.getByRole("button", { name: /Add to bag/ }).click();
  await expect(dialog.locator("img")).toHaveAttribute(
    "src",
    "./pasta-plate.webp",
  );
  await dialog.getByRole("button", { name: "Checkout" }).click();
  await expect(dialog).toContainText("Review order");
  await dialog.getByLabel("Close", { exact: true }).click();
  await site.getByRole("button", { name: "Browse the menu" }).click();
  await expect(dialog).toContainText("Morning pairing");
});

test("Tavola adds the olive oil and updates its subtotal", async ({ page }) => {
  const site = await open(page, "tavola");
  const oil = site.getByRole("article").filter({ hasText: "Olive oil" });
  await expect(oil).toContainText("Extra virgin · 500 ml");
  await oil.getByRole("button", { name: "Add to bag · €18" }).click();
  const bag = site.getByRole("dialog", { name: "Shopping bag" });
  await bag.getByRole("button", { name: "Add one Olive oil" }).click();
  await expect(bag).toContainText("Subtotal €36");
  await page.reload();
  await site.getByLabel("Shopping bag, 2").click();
  await bag.getByLabel("Remove one Olive oil").click();
  await expect(bag).toContainText("Subtotal €18");
  await bag.getByRole("button", { name: "Checkout" }).click();
  await bag.getByRole("button", { name: "Edit bag" }).click();
  await bag.getByRole("button", { name: "Checkout" }).click();
  await bag.getByRole("button", { name: "Confirm demo order" }).click();
  await expect(bag).toContainText("No order was placed");
  await page.reload();
  await expect(site.getByLabel("Shopping bag, 0")).toBeVisible();
});

test("Tavola loads only requested scenes and ignores superseded requests", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (request) => {
    // Phones may receive the 1280 px copy of each scene.
    if (request.url().endsWith(".webp"))
      requested.push(request.url().split("/").pop()!.replace("-1280", ""));
  });
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/afternoon{,-1280}.webp", async (route) => {
    await delayed;
    await route.continue();
  });
  const site = await open(page, "tavola");
  const time = site.getByRole("group", { name: "Time of day" });
  const title = site.getByRole("heading", { level: 1 });
  await expect.poll(() => requested).toContain("morning.webp");
  expect(requested).not.toContain("evening.webp");
  expect(requested).not.toContain("afternoon.webp");
  expect(requested).not.toContain("window.webp");
  try {
    await time.getByText("Afternoon").click();
    await expect.poll(() => requested).toContain("afternoon.webp");
    await expect(time).toHaveAttribute("aria-busy", "true");
    await expect(title).toHaveText("Mornings in Rome");
    await time.getByText("Evening").click();
    await expect(title).toHaveText("Evenings in Rome");
  } finally {
    release();
  }
  await expect(site.locator('.street[src="./afternoon.webp"]')).toHaveCount(0);
  await expect(time).toHaveAttribute("aria-busy", "false");
  await expect(title).toHaveText("Evenings in Rome");
});

test("Tavola retains the last scene after an image error and allows retry", async ({
  page,
}) => {
  await page.route("**/evening{,-1280}.webp", (route) => route.abort(), {
    times: 1,
  });
  const site = await open(page, "tavola");
  const time = site.getByRole("group", { name: "Time of day" });
  const evening = time.getByText("Evening");
  const failed = page.waitForEvent("requestfailed", (request) =>
    /evening(-1280)?\.webp$/.test(request.url()),
  );
  await evening.click();
  await failed;
  await expect(time).toHaveAttribute("aria-busy", "false");
  await expect(time.getByText("Morning")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await evening.click();
  await expect(evening).toHaveAttribute("aria-pressed", "true");
});

test("Tavola ignores invalid quantities and keeps the bag usable without storage", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!location.pathname.includes("/works/crema/")) return;
    localStorage.setItem(
      "crema:cart",
      JSON.stringify({
        "Pasta plate": -1,
        "Olive oil": 2,
        "Tavola cookbook": "1",
        Unknown: 12,
      }),
    );
    Object.defineProperty(Storage.prototype, "setItem", {
      value: () => {
        throw new DOMException("Storage full", "QuotaExceededError");
      },
    });
  });
  const site = await open(page, "tavola");
  await site.getByLabel("Shopping bag, 2").click();
  const bag = site.getByRole("dialog");
  await expect(bag).toContainText("Subtotal €36");
  await bag.getByLabel("Remove one Olive oil").click();
  await bag.getByLabel("Remove one Olive oil").click();
  await expect(bag).toContainText("Your bag is empty.");
  await page.keyboard.press("Escape");
  await expect(bag).toHaveCount(0);
  await expect(site.getByLabel("Shopping bag, 0")).toBeVisible();
});

test("Tavola keeps the first screen in place after closing search", async ({
  page,
}) => {
  const site = await open(page, "tavola");
  const windowImage = site.locator("#about img");
  await windowImage.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      windowImage.evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await site.getByRole("link", { name: "Back to top" }).click();
  await site.getByRole("button", { name: "Search stories" }).click();
  await expect(site.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(site.getByRole("dialog")).toHaveCount(0);
  await expect(site.locator(".trattoria")).toBeInViewport({ ratio: 0.99 });
});

test("Tavola fetches the journal art as the reader reaches the stories", async ({
  page,
}) => {
  const site = await open(page, "tavola");
  const art = site.locator(".story img").first();
  await expect(art).toBeAttached();
  await expect(art).not.toHaveAttribute("src");
  await art.scrollIntoViewIfNeeded();
  await expect(art).toHaveAttribute("src", /\.webp$/);
  await art.evaluate((image: HTMLImageElement) => image.decode());
});
