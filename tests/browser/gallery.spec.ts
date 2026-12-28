import { test, expect, type Page } from "@playwright/test";

async function compareFirstTwo(page: Page) {
  await page.getByLabel("Compare sites").click();
  const picker = page.getByRole("dialog", { name: "Compare sites" });
  await picker.getByLabel("Between Worlds", { exact: true }).click();
  await picker.getByLabel("Phase Shift", { exact: true }).click();
  await picker.getByRole("link", { name: "Compare" }).click();
}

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

test("the gallery follows the system until one click saves a theme across views", async ({
  page,
}) => {
  const light = page.getByRole("button", { name: "Switch to light mode" });
  const dark = page.getByRole("button", { name: "Switch to dark mode" });
  const gallery = page.locator(".gallery-ui").first();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(gallery).toHaveCSS("color-scheme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(gallery).toHaveCSS("color-scheme", "dark");
  await light.click();
  await expect(gallery).toHaveCSS("color-scheme", "light");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await dark.click();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(gallery).toHaveCSS("color-scheme", "dark");
  await page.getByRole("button", { name: "Details for Noma" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("color-scheme", "dark");
  await page.getByLabel("Close details").click();
  await page.reload();
  await expect(gallery).toHaveCSS("color-scheme", "dark");
  await compareFirstTwo(page);
  await expect(page.getByRole("heading", { name: "Compare" })).toBeVisible();
  await expect(page.getByRole("main")).toHaveCSS("color-scheme", "dark");
  await page.getByLabel("Back to gallery").click();
  await light.click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(gallery).toHaveCSS("color-scheme", "light");
});

test("Golden Crane keeps the collection and wordmark across color modes", async ({
  page,
}) => {
  const banner = page.getByRole("banner");
  const title = banner.getByRole("img", { name: "Vibe Gallery" });
  await expect(banner).not.toContainText(/web collection|take a tour/i);
  const card = page.getByRole("article").first();
  const search = page.getByRole("searchbox");
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("button", { name: "Save Between Worlds" }).click();
  await search.fill("In Motion");
  await page.evaluate(() => document.fonts.ready);
  const position = await card.boundingBox();
  const art = () =>
    banner.evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
  await expect.poll(art).toContain("golden-crane-day.webp");
  const wordmark = title.locator("svg");
  await expect(wordmark).toBeVisible();
  const logo = await wordmark.innerHTML();
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(art).toContain("golden-crane-night.webp");
  await expect(banner).toHaveCSS("background-image", "none");
  await expect(banner).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect
    .poll(() =>
      banner.evaluate((el) => getComputedStyle(el, "::after").backgroundImage),
    )
    .toContain("crane-pine.webp");
  await expect(page.locator(".ink-gallery")).toHaveCSS(
    "background-color",
    "rgb(20, 19, 16)",
  );
  await expect(search).toHaveValue("In Motion");
  expect(await card.boundingBox()).toEqual(position);
  await page.reload();
  await expect.poll(art).toContain("golden-crane-night.webp");
  await expect(
    page.getByRole("button", { name: "Save Between Worlds" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(wordmark).toBeVisible();
  expect(await wordmark.innerHTML()).toBe(logo);
});

test("a previous Landscape preference keeps saved works and layout on Golden Crane", async ({
  page,
}) => {
  await page.evaluate(() =>
    localStorage.setItem(
      "vibe-gallery:preferences",
      JSON.stringify({
        artwork: "landscape",
        saved: ["/sites/in-motion/", "/sites/prism/", "/sites/crema/", "sample:Crema"],
        list: true,
        showSamples: false,
      }),
    ),
  );
  await page.reload();
  await expect(page.getByRole("button", { name: "List view" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("switch")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Save Between Worlds" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() =>
      page
        .getByRole("banner")
        .evaluate((el) => getComputedStyle(el, "::before").backgroundImage),
    )
    .toContain("golden-crane-");
  await page.getByRole("button", { name: "Grid view" }).click();
  const preferences = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("vibe-gallery:preferences")!),
  );
  expect(preferences).toEqual({
    saved: ["/sites/between-worlds/", "/sites/badass/", "/sites/tavola/"],
    list: false,
    showSamples: false,
  });
});

test("filter live work, save, and open template notes", async ({ page }) => {
  await page.getByRole("button", { name: "Details for Noma" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Close details").click();
  await expect(page.getByRole("link", { name: /Noma/ })).toHaveAttribute(
    "href",
    "/sites/noma/",
  );
  await page.getByRole("combobox", { name: "Category" }).click();
  await page.getByRole("option", { name: /Animation/ }).click();
  await page.getByRole("searchbox").fill("動畫");
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Save Between Worlds" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Saved/ }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText("Between Worlds");
});

test("category menu follows search results and resets from Saved", async ({
  page,
}) => {
  const category = page.getByRole("combobox", { name: "Category" });
  const experimental = page.getByRole("option", { name: /Experimental/ });
  await page.getByRole("searchbox").fill("Phase Shift");
  await category.click();
  await expect(experimental).toContainText("1");
  await expect(page.getByRole("option", { name: /Animation/ })).toContainText(
    "0",
  );
  await experimental.click();
  await expect(category).toHaveText(/Experimental\s*1/);
  await page.getByLabel("Clear search").click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(category).toHaveText(/Experimental\s*2/);
  await category.press("Enter");
  await expect(experimental).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(category).toBeFocused();
  await expect(category).toContainText("Experimental");
  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(category).toHaveText("Category");
  await category.click();
  await page.getByRole("option", { name: /All categories/ }).click();
  await expect(page.getByRole("button", { name: "All sites" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("remember the layout and return focus after closing site details", async ({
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
  const details = page.getByRole("button", { name: "Details for Noma" });
  await expect(details).toHaveText("Details");
  await details.press("Enter");
  await expect(page.getByRole("dialog", { name: "Noma" })).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Site details");
  await page.keyboard.press("Escape");
  await expect(details).toBeFocused();
  await page.getByLabel("Clear search").click();
  await expect(search).toHaveValue("");
  const grid = page.getByRole("button", { name: "Grid view" });
  await grid.click();
  await expect(grid).toHaveAttribute("aria-pressed", "true");
  await expect(list).toHaveAttribute("aria-pressed", "false");
});

test("switch between the story, particle waves and sculpture and back", async ({
  page,
}) => {
  await page.getByRole("link", { name: /Between Worlds/ }).click();
  await expect(page).toHaveURL(/\/sites\/between-worlds\/?$/);
  await expect(page.locator("#pigment")).toBeVisible();
  await page.getByRole("button", { name: "Fantasy" }).click();
  await expect(page.locator("#moon")).toHaveAttribute("data-world", "fantasy");
  const nav = page.getByRole("navigation", { name: "Gallery navigation" });
  await nav.getByLabel("Open gallery menu").click();
  await expect(nav.getByLabel("Next site: Badass")).toBeVisible();
  await nav.getByRole("link", { name: "Phase Shift", exact: true }).click();
  await expect(nav.getByLabel("Open gallery menu")).toBeVisible();
  const waves = page.frameLocator("iframe[title='Phase Shift']");
  await waves.getByRole("button", { name: "Orbit" }).click();
  await expect(waves.getByLabel("rate", { exact: true })).toHaveValue("76");
  await expect(waves.locator("canvas")).toBeVisible();
  await nav.getByLabel("Open gallery menu").click();
  await nav.getByRole("link", { name: "Forma", exact: true }).click();
  await expect(nav.getByLabel("Open gallery menu")).toBeVisible();
  const frame = page.frameLocator('iframe[title="Forma"]:not([inert])');
  await frame.getByRole("button", { name: /Next object/ }).click();
  await expect(frame.locator("#caption")).toContainText("Orbit");
  await frame.getByLabel("Citron").click();
  await expect(frame.getByLabel("Citron")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.reload();
  await expect(frame.locator("canvas")).toBeVisible();
  await nav.getByLabel("Open gallery menu").click();
  await nav.getByRole("link", { name: "Back to gallery" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
});

test("the outer page matches each work and restores the gallery background", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const root = page.locator("html");
  const theme = page.locator('head meta[name="theme-color"]');
  await expect(root).toHaveCSS("background-color", "rgb(20, 19, 16)");
  await page.goto("/sites/poppiq/");
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    "content",
    /viewport-fit=cover/,
  );
  const paper = await page
    .frameLocator("iframe")
    .locator("body")
    .evaluate((body) => getComputedStyle(body).backgroundColor);
  await expect(root).toHaveCSS("background-color", paper);
  await expect(theme).toHaveAttribute("content", "#ffdae7");

  const menu = page.getByLabel("Open gallery menu");
  await menu.click();
  await page.getByLabel("Previous site: Phase Shift").click();
  await expect(root).toHaveCSS("background-color", "rgb(4, 5, 9)");
  await expect(theme).toHaveAttribute("content", "#040509");
  await menu.click();
  await page.getByLabel("Back to gallery").click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await expect(root).toHaveCSS("background-color", "rgb(20, 19, 16)");
  await expect(theme).toHaveCount(0);
});

test("the full-screen work keeps its controls and the gallery has a compact keyboard menu", async ({
  page,
}) => {
  await page.goto("/sites/forma/");
  const nav = page.getByRole("navigation", { name: "Gallery navigation" });
  const toggle = nav.getByRole("button", { name: /gallery menu/ });
  await expect(toggle).toHaveAccessibleName("Open gallery menu");
  await expect(toggle.getByText("Menu", { exact: true })).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect((await nav.boundingBox())!.height).toBeLessThanOrEqual(44);
  expect((await nav.boundingBox())!.width).toBeLessThanOrEqual(44);
  const work = page.locator("iframe[title=Forma]");
  await expect(work).toHaveJSProperty("inert", false);
  const bounds = (await work.boundingBox())!;
  expect(bounds).toMatchObject({ x: 0, y: 0 });
  expect(bounds.width).toBeCloseTo(page.viewportSize()!.width, 0);
  expect(bounds.height).toBeCloseTo(page.viewportSize()!.height, 0);

  await expect(nav.locator("a")).toHaveCount(0);
  await page.keyboard.press("?");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const current = nav.locator('[aria-current="page"]');
  await expect(current).toHaveAccessibleName("Forma");
  await page.keyboard.press("ArrowLeft");
  await expect(current).toHaveAccessibleName("Mae Lee");
  await page.keyboard.press("ArrowRight");
  await expect(current).toHaveAccessibleName("Forma");
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await toggle.click();
  await work.contentFrame().getByLabel("Iris").click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  const canvas = work
    .contentFrame()
    .getByRole("img", { name: /chrome sculpture/ });
  await canvas.press("ArrowRight");
  await expect(page).toHaveURL(/\/sites\/forma\/?$/);
});

test("comparison starts only visible works and keeps them on resize", async ({
  page,
  isMobile,
}) => {
  const loads: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "document" && request.url().includes("/works/"))
      loads.push(new URL(request.url()).pathname);
  });
  await page.goto("/compare/?left=/sites/phase-shift/&right=/sites/forma/");
  const waves = page.frameLocator('iframe[title="Phase Shift"]');
  await waves.getByRole("button", { name: "Orbit" }).click();
  const forma = page.locator('iframe[title="Forma"]');
  if (isMobile) {
    await expect(forma).toHaveCount(0);
    expect(loads).toEqual(["/works/phase-shift/index.html"]);
    await page.setViewportSize({ width: 900, height: 540 });
  }
  await expect(forma).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Preview Forma").click();
  await expect(forma).toBeVisible();
  await page.getByLabel("Preview Phase Shift").click();
  await expect(waves.getByLabel("rate", { exact: true })).toHaveValue("76");
  expect(loads.sort()).toEqual([
    "/works/forma/index.html",
    "/works/phase-shift/index.html",
  ]);
});

test("compare two interactive pages with reloadable selections", async ({
  page,
}) => {
  await compareFirstTwo(page);
  await page.getByLabel("First site").selectOption({ label: "Forma" });
  await expect(page.locator("iframe[title=Forma]")).toBeVisible();
  await page.getByLabel("Swap sides").click();
  await page.reload();
  await expect(page.getByLabel("Second site")).toHaveValue("/sites/forma/");
  await expect(
    page.frameLocator("iframe[title='Phase Shift']").getByLabel("Wave presets"),
  ).toBeVisible();
  await expect(
    page
      .frameLocator("iframe[title='Phase Shift']")
      .getByLabel("Gallery navigation"),
  ).toHaveCount(0);
});

test("the home grid features three picks once and lists the rest alphabetically", async ({
  page,
  isMobile,
}) => {
  const featured = page.getByRole("region", { name: "Featured" });
  const titles = page.locator(".site-title");
  const picks = ["Between Worlds", "Badass", "Mae Lee"];
  const more = [
    "Forma",
    "Kado",
    "Little Planet",
    "Noma",
    "Phase Shift",
    "Poppiq",
    "Tavola",
    "Yuki Mori",
  ];
  await expect(featured.locator(".site-title")).toHaveText(picks);
  await expect(titles).toHaveText([...picks, ...more]);
  await expect(titles.locator("svg")).toHaveCount(0);
  const cards = page.getByRole("article");
  await expect(cards.first()).not.toContainText("VG-001");
  await expect(cards.nth(2)).toBeInViewport({ ratio: 1 });
  const top = await cards.evaluateAll((items) =>
    items.map((item) => item.getBoundingClientRect().top),
  );
  expect(top.filter((y) => y === top[0])).toHaveLength(isMobile ? 1 : 3);
  expect(top[1]).toBe(top[2]);
  expect(top.filter((y) => y === top[3])).toHaveLength(isMobile ? 2 : 4);

  const alphabetical = [...picks, ...more].sort((a, b) =>
    a.localeCompare(b, "en"),
  );
  await page.getByRole("searchbox").fill("React");
  await expect(featured).toHaveCount(0);
  await expect(titles).toHaveText(alphabetical);
  await page.getByLabel("Clear search").click();
  await expect(featured).toBeVisible();
  await page.getByRole("button", { name: "List view" }).click();
  await expect(featured).toHaveCount(0);
  await expect(titles).toHaveText(alphabetical);
  await expect(titles.locator("svg")).toHaveCount(0);
  await expect(cards.nth(1)).toContainText("VG-001");
  await expect(cards.nth(1)).toContainText(
    "Follow a trail of light from a moonlit lake to a forest.",
  );
});

test("hover keeps the thumbnail and title in place in both layouts", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "Requires a hovering pointer");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => document.fonts.ready);
  const link = page.getByRole("article").first().getByRole("link");
  const cover = link.locator("img");
  const title = link.locator(".site-title");
  for (const layout of ["Grid view", "List view"]) {
    await page.getByRole("button", { name: layout }).click();
    const coverBefore = await cover.boundingBox();
    const titleBefore = await title.boundingBox();
    await cover.hover();
    await link.evaluate((el) =>
      Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
    );
    expect(await cover.boundingBox()).toEqual(coverBefore);
    expect(await title.boundingBox()).toEqual(titleBefore);
  }
});

test("gallery displays English and accepts Chinese search terms", async ({
  page,
}) => {
  const title = page.getByRole("img", { name: "Vibe Gallery", exact: true });
  await expect(title).toBeVisible();
  await expect(page).toHaveTitle("Vibe Gallery");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("switch", { name: "Show samples" })).toHaveCount(
    0,
  );
  expect(await page.locator("body").innerText()).not.toMatch(/\p{Script=Han}/u);
  await expect(page.getByRole("article").first()).toBeInViewport();
  await page.getByRole("searchbox").fill("刊物");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article")).toContainText("Tavola");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("catalogue numbers stay searchable and the reading links to the work", async ({
  page,
}) => {
  const search = page.getByRole("searchbox");
  await search.fill("vg-002");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article")).toContainText("Phase Shift");
  await page.getByRole("button", { name: "Details for Phase Shift" }).click();
  const dialog = page.getByRole("dialog", { name: "Phase Shift" });
  await expect(dialog).toContainText("Depth");
  expect(await dialog.innerText()).not.toMatch(/\p{Script=Han}/u);
  await dialog.getByRole("link", { name: "Visit site" }).click();
  await expect(page).toHaveURL(/\/sites\/phase-shift\/?$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("site details follow the filtered collection and reopen at the selected work", async ({
  page,
}) => {
  await page.getByRole("searchbox").fill("Experimental");
  const trigger = page.getByRole("button", {
    name: "Details for Little Planet",
  });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Little Planet");
  await expect(dialog).toContainText("3 / 4");
  await dialog.getByRole("button", { name: "Next work" }).click();
  await expect(dialog).toHaveAccessibleName("Phase Shift");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toHaveAccessibleName("Badass");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toHaveAccessibleName("Forma");
  await expect(
    dialog.getByRole("link", { name: "Visit site" }),
  ).toHaveAttribute("href", "/sites/forma/");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toHaveAccessibleName("Badass");
  await expect(dialog.getByRole("link")).toHaveAttribute(
    "href",
    "/sites/badass/",
  );
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toHaveAccessibleName("Phase Shift");
  await dialog.getByRole("button", { name: "Previous work" }).click();
  await expect(dialog).toHaveAccessibleName("Little Planet");
  await expect(dialog.getByRole("link")).toHaveAttribute(
    "href",
    "/sites/little-planet/",
  );
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(dialog).toHaveAccessibleName("Little Planet");
  await page.keyboard.press("Escape");
  await page.getByRole("searchbox").fill("Little Planet");
  await trigger.click();
  await expect(dialog).toHaveAccessibleName("Little Planet");
  await expect(dialog.getByRole("button", { name: "Next work" })).toHaveCount(
    0,
  );
});

test("stack discovery works in the grid, list, notes and comparison", async ({
  page,
}) => {
  const cards = page.getByRole("article");
  await expect(cards.filter({ hasText: "Noma" })).toHaveCount(1);
  await page.getByRole("searchbox").fill("React Vite Tailwind");
  await expect(cards).toHaveCount(11);
  for (const card of await cards.all())
    await expect(card).toContainText("React · Vite");
  await page.getByRole("searchbox").fill("vitest");
  await expect(cards).toHaveCount(1);
  await page.getByLabel("List view").click();
  await expect(cards).toContainText("Canvas 2D");
  await page.getByLabel("Details for Phase Shift").click();
  await page.getByText("Technology & tests").click();
  await expect(page.getByRole("dialog")).toContainText("Vitest · Playwright");
  await page.getByLabel("Close details").click();
  await page.getByLabel("Compare sites").click();
  const picker = page.getByRole("dialog", { name: "Compare sites" });
  await expect(
    picker.getByLabel("Phase Shift", { exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await picker.getByLabel("Between Worlds", { exact: true }).click();
  await picker.getByRole("link", { name: "Compare" }).click();
  await expect(
    page.getByText("Drag Depth to stretch the waves."),
  ).toBeVisible();
  await page.getByLabel("Details about design, technology and tests").click();
  const comparison = page.locator(".pair-details");
  await expect(comparison).not.toContainText("Next.js (Gallery)");
  await expect(
    comparison.getByRole("region", { name: "B details for Between Worlds" }),
  ).toContainText("Node.js test runner · Playwright");
  await expect(
    comparison.getByRole("region", { name: "A details for Phase Shift" }),
  ).toContainText("Vitest · Playwright");
  await page.getByLabel("First site").selectOption({ label: "Forma" });
  await expect(
    comparison.getByRole("region", { name: "A details for Forma" }),
  ).toContainText("Tailwind CSS · WebGL 2 · Canvas 2D");
  await page
    .getByRole("button", { name: "Details about design, technology and tests" })
    .click();
  await expect(page.locator('iframe[title="Forma"]')).toBeVisible();
});

test("the next arrow uses the route just committed by the switcher", async ({
  page,
}) => {
  await page.goto("/sites/forma/");
  await page.getByLabel("Open gallery menu").click();
  const menu = page.getByRole("navigation", { name: "Gallery navigation" });
  // Dispatch the right arrow at the first observable DOM update. A second
  // Playwright command can miss the gap before passive effects run.
  await menu.evaluate((nav) => {
    const observer = new MutationObserver(() => {
      if (!nav.querySelector('a[aria-current="page"][href="/sites/mae-lee/"]'))
        return;
      observer.disconnect();
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });
    observer.observe(nav, { subtree: true, attributeFilter: ["aria-current"] });
  });
  const reachedMaeLee = page.waitForURL(/\/sites\/mae-lee\//);
  await page.keyboard.press("ArrowLeft");
  await reachedMaeLee;
  await expect(menu.locator('[aria-current="page"]')).toHaveAccessibleName("Forma");
  await expect(page).toHaveURL(/\/sites\/forma\//);
});

test("pin a scene, reload, then resume touring", async ({ page }) => {
  await page.goto("/sites/between-worlds/?ref=gallery");
  await expect(page.locator("#pigment")).toBeVisible();
  await page.keyboard.press("3");
  await expect(page).toHaveURL(/ref=gallery&scene=fantasy/);
  await page.reload();
  await expect(page.locator("#moon")).toHaveAttribute("data-world", "fantasy");
  await expect(page.getByLabel("Copy scene link")).toBeVisible();
  await page.getByLabel("Automatically switch scenes").click();
  await expect(page).toHaveURL(/between-worlds\/?\?ref=gallery$/);
});

test("Phase Shift controls only the wave and can reset its shape", async ({
  page,
}) => {
  await page.goto("/sites/phase-shift/");
  const waves = page.frameLocator("iframe[title='Phase Shift']");
  const canvas = waves.locator("canvas");
  const rate = waves.getByLabel("rate", { exact: true });
  await expect(canvas).toBeVisible();
  const sliders = waves.getByRole("slider");
  await expect(sliders).toHaveCount(3);
  expect(
    await sliders.evaluateAll((inputs: HTMLInputElement[]) =>
      inputs.map((input) => input.labels?.length),
    ),
  ).toEqual([1, 1, 1]);
  await expect(waves.locator("audio, video")).toHaveCount(0);
  await expect(waves.getByRole("button", { name: /sound/i })).toHaveCount(0);
  await waves.getByRole("button", { name: "Still" }).click();
  await expect(rate).toHaveValue("18");
  await rate.fill("0");
  await expect(rate).toHaveValue("0");
  await waves.getByLabel("depth", { exact: true }).fill("88");
  await expect(waves.getByLabel("depth", { exact: true })).toHaveValue("88");
  await waves.getByLabel("Reset waves").click();
  await expect(rate).toHaveValue("42");
  await expect(waves.getByLabel("depth", { exact: true })).toHaveValue("78");
  await expect(waves.getByRole("button", { name: "Drift" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("choose a sculpture and control its rotation", async ({
  page,
  isMobile,
}) => {
  await page.goto("/sites/forma/");
  const frame = page.frameLocator("iframe");
  await frame.getByRole("button", { name: "Objects" }).click();
  await frame.getByRole("button", { name: /Knot/ }).click();
  await expect(frame.locator("#caption")).toContainText("Knot");
  await frame.getByRole("button", { name: /Spin/ }).click();
  await expect(frame.getByRole("button", { name: /Stop/ })).toBeVisible();
  await frame.getByRole("img", { name: /Knot/ }).press("ArrowUp");
  await expect(frame.getByRole("button", { name: /Spin/ })).toBeVisible();
  if (!isMobile) {
    await expect(frame.getByRole("banner")).toBeInViewport({ ratio: 1 });
  }
  const swatch = frame.getByLabel("Iris");
  await expect(swatch).toHaveCSS("width", "44px");
  await swatch.click();
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
});

test("Between Worlds tells a three-scene story without personal links", async ({
  page,
  browserName,
}) => {
  test.slow(
    browserName === "webkit",
    "Canvas transitions can take longer on Linux WebKit",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/sites/between-worlds/");
  await expect(page).toHaveTitle("Between Worlds · Vibe Gallery");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /interactive story/,
  );
  await expect(page.locator("#pigment")).toBeVisible();
  const story = page.getByRole("region", { name: "Between Worlds" });
  await expect(
    story.getByRole("heading", { name: "Between Worlds" }),
  ).toBeVisible();
  await expect(story.getByRole("link")).toHaveCount(0);
  await expect(story).toContainText("A lantern draws a golden path");
  for (const [label, id, caption] of [
    ["Tech", "tech", "The path turns neon"],
    ["Fantasy", "fantasy", "a white stag"],
  ]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    // Selection is immediate. The caption follows the painted scene.
    await expect(story).toHaveAttribute("data-world", id);
    await expect(story).toHaveAttribute("data-tone", id, {
      timeout: browserName === "webkit" ? 30_000 : 5_000,
    });
    await expect(story).toContainText(caption);
  }
});

test("try a work from site details, save it and undo removal in Saved", async ({
  page,
}) => {
  const details = page.getByRole("button", {
    name: "Details for Between Worlds",
  });
  await details.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Between Worlds");
  await expect(dialog).toContainText(
    "Click or tap the water, street or trail as the story plays.",
  );
  await dialog.getByLabel("Next work").click();
  await expect(dialog).toHaveAccessibleName("Badass");
  await dialog.getByLabel("Next work").click();
  await expect(dialog).toHaveAccessibleName("Mae Lee");
  await dialog.getByLabel("Next work").click();
  await expect(dialog).toHaveAccessibleName("Forma");
  await dialog.getByLabel("Close details").click();
  await page.getByLabel("Details for Phase Shift").click();
  await dialog.getByRole("button", { name: "Try it here" }).click();
  await expect(dialog).toContainText("Drag Depth to stretch the waves.");
  await page
    .frameLocator('iframe[title="Phase Shift"]')
    .getByRole("button", { name: "Orbit" })
    .click();
  await dialog.getByRole("button", { name: "Details", exact: true }).click();
  await expect(dialog.locator("iframe")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await dialog.getByLabel("Close details").click();
  await expect(page.getByLabel("Details for Phase Shift")).toBeFocused();
  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("Phase Shift");
  await page.getByLabel("Save Phase Shift").click();
  await expect(
    page.getByRole("heading", { name: "No saved sites yet" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("article")).toContainText("Phase Shift");
});

test("comparison lets visitors change their picks and preserves a live setting on swap", async ({
  page,
  isMobile,
}) => {
  await page.getByRole("button", { name: "Compare sites" }).click();
  const picker = page.getByRole("dialog");
  await picker.getByLabel("Phase Shift", { exact: true }).click();
  await picker.getByLabel("Noma", { exact: true }).click();
  await expect(picker).toContainText("Next pick replaces A (Phase Shift)");
  await picker.getByLabel("Forma", { exact: true }).click();
  await expect(picker.getByLabel("Forma", { exact: true })).toContainText("A");
  await expect(picker.getByLabel("Noma", { exact: true })).toContainText("B");
  await expect(
    picker.getByLabel("Phase Shift", { exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await picker.getByLabel("Remove Forma").click();
  await picker.getByLabel("Phase Shift", { exact: true }).click();
  await picker.getByLabel("Remove Noma").click();
  await picker.getByLabel("Forma", { exact: true }).click();
  await picker.getByRole("link", { name: "Compare" }).click();
  const waves = page.frameLocator('iframe[title="Phase Shift"]');
  await waves.getByRole("button", { name: "Orbit" }).click();
  if (isMobile) {
    const preview = page.locator(".pair-work").filter({
      has: page.locator('iframe[title="Phase Shift"]'),
    });
    await page.getByLabel("Details about design, technology and tests").click();
    await expect(page.locator('iframe[title="Phase Shift"]')).toBeHidden();
    await expect(preview).not.toBeInViewport();
    await expect(preview).toHaveCSS("content-visibility", "hidden");
    await page.getByRole("button", { name: "Back to live preview" }).click();
    await expect(waves.getByLabel("rate", { exact: true })).toHaveValue("76");
    await expect(preview).toBeInViewport();
    await page.getByLabel("Preview Forma").click();
    await expect(page.locator('iframe[title="Phase Shift"]')).toBeHidden();
    await expect(preview).not.toBeInViewport();
  }
  await page.getByLabel("Swap sides").click();
  await expect(page.getByLabel("First site")).toHaveValue("/sites/forma/");
  await expect(waves.getByLabel("rate", { exact: true })).toHaveValue("76");
  if (isMobile) await page.getByLabel("Preview Forma").click();
  await page.getByRole("button", { name: "Save Forma" }).click();
  await page.getByLabel("Back to gallery").click();
  await expect(page.getByLabel("Save Forma")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("returning from a site keeps search, layout and reading position", async ({
  page,
}) => {
  await page.getByLabel("List view").click();
  await page.getByRole("searchbox").fill("React");
  const kado = page.getByRole("link", { name: /Kado/ });
  await kado.scrollIntoViewIfNeeded();
  const top = await kado.evaluate((el) => el.getBoundingClientRect().top);
  await kado.click();
  await page.getByLabel("Open gallery menu").click();
  await page.getByLabel("Save Kado").click();
  await page.getByLabel("Back to gallery").click();
  await expect(page.getByRole("searchbox")).toHaveValue("React");
  await expect(page.getByLabel("Save Kado")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("List view")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect
    .poll(async () =>
      Math.abs(
        (await kado.evaluate((el) => el.getBoundingClientRect().top)) - top,
      ),
    )
    .toBeLessThan(3);
});

test("existing comparisons use the renamed works", async ({ page }) => {
  await page.goto("/compare/?left=/sites/crema/&right=/sites/prism/");
  await expect(page.getByLabel("First site")).toHaveValue("/sites/tavola/");
  await expect(page.getByLabel("Second site")).toHaveValue("/sites/badass/");
  await page.getByLabel("Swap sides").click();
  const query = new URL(page.url()).searchParams;
  expect(query.get("left")).toBe("/sites/badass/");
  expect(query.get("right")).toBe("/sites/tavola/");
});

test("start a comparison from site details", async ({ page }) => {
  await page
    .getByRole("button", { name: "Details for Between Worlds" })
    .click();
  const details = page.getByRole("dialog", { name: "Between Worlds" });
  await details
    .getByRole("button", { name: "Compare Between Worlds with another site" })
    .click();
  const picker = page.getByRole("dialog", { name: "Compare sites" });
  await expect(
    picker.getByLabel("Between Worlds", { exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await picker.getByLabel("Kado", { exact: true }).click();
  await picker.getByRole("link", { name: "Compare" }).click();
  await expect(page.getByLabel("Second site")).toHaveValue("/sites/kado/");
  await expect(page.getByLabel("First site")).toHaveValue("/sites/between-worlds/");
});

test("games and creative tools have dedicated categories", async ({ page }) => {
  for (const [category, name] of [
    ["Games", "Little Planet"],
    ["Tools", "Badass"],
  ]) {
    await page.getByRole("combobox", { name: "Category" }).click();
    await page.getByRole("option", { name: new RegExp(category) }).click();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.getByRole("article")).toContainText(name);
  }
});
