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

test("appearance follows the system or a saved override across gallery views", async ({
  page,
}) => {
  async function choose(mode: string) {
    await page.getByRole("button", { name: "Appearance", exact: true }).click();
    await page.getByRole("button", { name: mode, exact: true }).click();
    await page.getByLabel("Close appearance").click();
  }

  const gallery = page.locator(".gallery-ui").first();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(gallery).toHaveCSS("color-scheme", "light");
  await choose("Dark");
  await expect(gallery).toHaveCSS("color-scheme", "dark");
  await page.getByRole("button", { name: "Curator’s note for Noma" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("color-scheme", "dark");
  await page.getByLabel("Close preview").click();
  await page.reload();
  await expect(gallery).toHaveCSS("color-scheme", "dark");
  await page.getByLabel("Compare sites").click();
  await expect(page.getByRole("heading", { name: "Compare" })).toBeVisible();
  await expect(page.getByRole("main")).toHaveCSS("color-scheme", "dark");
  await page.getByLabel("Back to gallery").click();
  await choose("Light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(gallery).toHaveCSS("color-scheme", "light");
  await choose("System");
  await expect(gallery).toHaveCSS("color-scheme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(gallery).toHaveCSS("color-scheme", "light");
});

test("Golden Crane keeps the collection and wordmark across color modes", async ({
  page,
}) => {
  const menu = page.getByRole("button", { name: "Appearance", exact: true });
  const panel = page.getByRole("dialog", { name: "Appearance" });
  const banner = page.getByRole("banner");
  const title = banner.getByRole("img", { name: "Vibe Gallery" });
  await expect(banner).not.toContainText(/web collection/i);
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
  await menu.click();
  await expect(panel.getByRole("group", { name: "Artwork" })).toHaveCount(0);
  await expect(panel.getByRole("group", { name: "Color mode" })).toBeVisible();
  await panel.getByRole("button", { name: "Dark" }).click();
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
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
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
        saved: ["/sites/in-motion/"],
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
    saved: ["/sites/in-motion/"],
    list: false,
    showSamples: false,
  });
});

test("filter live work, save, and open template notes", async ({ page }) => {
  await page.getByRole("button", { name: "Curator’s note for Noma" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Close preview").click();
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
  await expect(page.getByRole("article")).toHaveCount(4);
  await expect(category).toHaveText(/Experimental\s*4/);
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
  const preview = page.getByRole("button", { name: "Curator’s note for Noma" });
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

test("switch between the story, particle waves and sculpture and back", async ({
  page,
}) => {
  await page.getByRole("link", { name: /Between Worlds/ }).click();
  await expect(page).toHaveURL(/\/sites\/in-motion\/?$/);
  await expect(page.locator("#pigment")).toBeVisible();
  await page.getByRole("button", { name: "Fantasy" }).click();
  await expect(page.locator("#moon")).toHaveAttribute("data-world", "fantasy");
  const nav = page.getByRole("navigation", { name: "Gallery navigation" });
  await nav.getByLabel("Open gallery menu").click();
  await nav.getByLabel("Next site: Phase Shift").click();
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

test("the full-screen work keeps its controls and the gallery has a compact keyboard menu", async ({
  page,
}) => {
  await page.goto("/sites/forma/");
  const nav = page.getByRole("navigation", { name: "Gallery navigation" });
  const toggle = nav.getByRole("button");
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

  await page.keyboard.press("?");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const current = nav.locator('[aria-current="page"]');
  await expect(current).toHaveAccessibleName("Forma");
  await page.keyboard.press("ArrowLeft");
  await expect(current).toHaveAccessibleName("Phase Shift");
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
    page.frameLocator("iframe[title='Phase Shift']").getByLabel("Wave presets"),
  ).toBeVisible();
  await expect(
    page
      .frameLocator("iframe[title='Phase Shift']")
      .getByLabel("Gallery navigation"),
  ).toHaveCount(0);
});

test("compact grid shows multiple rows of the collection on arrival", async ({
  page,
  isMobile,
}) => {
  const cards = page.getByRole("article");
  await expect(cards.first()).not.toContainText("VG-001");
  const columns = isMobile ? 2 : 4;
  await expect(cards.nth(isMobile ? 5 : 7)).toBeInViewport({ ratio: 1 });
  const top = await cards.evaluateAll((items) =>
    items.map((item) => item.getBoundingClientRect().top),
  );
  expect(top.filter((y) => y === top[0])).toHaveLength(columns);
  await page.getByRole("button", { name: "List view" }).click();
  await expect(cards.first()).toContainText("VG-001");
  await expect(cards.first()).toContainText(
    "Follow a trail of light from a moonlit lake to a forest.",
  );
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
  await page
    .getByRole("button", { name: "Curator’s note for Phase Shift" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Phase Shift" });
  await expect(dialog).toContainText("Depth");
  expect(await dialog.innerText()).not.toMatch(/\p{Script=Han}/u);
  await dialog.getByRole("link", { name: "Visit site" }).click();
  await expect(page).toHaveURL(/\/sites\/phase-shift\/?$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("preview pages follow the filtered collection and reopen at the selected work", async ({
  page,
}) => {
  await page.getByRole("combobox", { name: "Category" }).click();
  await page.getByRole("option", { name: /Experimental/ }).click();
  const trigger = page.getByRole("button", {
    name: "Curator’s note for Little Planet",
  });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Little Planet");
  await expect(dialog).toContainText("3 / 4");
  await dialog.getByRole("button", { name: "Next work" }).click();
  await expect(dialog).toHaveAccessibleName("badass");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toHaveAccessibleName("Phase Shift");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toHaveAccessibleName("Forma");
  await expect(
    dialog.getByRole("link", { name: "Visit site" }),
  ).toHaveAttribute("href", "/sites/forma/");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toHaveAccessibleName("Phase Shift");
  await expect(dialog.getByRole("link")).toHaveAttribute(
    "href",
    "/sites/phase-shift/",
  );
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toHaveAccessibleName("badass");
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
  await expect(cards.nth(3)).toContainText("Noma");
  await page.getByRole("searchbox").fill("React Vite Tailwind");
  await expect(cards).toHaveCount(11);
  for (const card of await cards.all())
    await expect(card).toContainText("React · Vite");
  await page.getByRole("searchbox").fill("vitest");
  await expect(cards).toHaveCount(1);
  await page.getByLabel("List view").click();
  await expect(cards).toContainText("Canvas 2D");
  await page.getByLabel("Curator’s note for Phase Shift").click();
  await expect(page.getByRole("dialog")).toContainText("Vitest · Playwright");
  await page.getByLabel("Close preview").click();
  await page.getByLabel("Compare sites").click();
  await expect(page.getByText(/Next\.js \(Gallery\)/)).toBeVisible();
  await expect(page.getByText(/Vitest · Playwright/)).toBeVisible();
  await page.getByLabel("First site").selectOption({ label: "Forma" });
  await expect(
    page.getByText(/Tailwind CSS · WebGL 2 · Canvas 2D/),
  ).toBeVisible();
});

test("pin a scene, reload, then resume touring", async ({ page }) => {
  await page.goto("/sites/in-motion/?ref=gallery");
  await expect(page.locator("#pigment")).toBeVisible();
  await page.keyboard.press("3");
  await expect(page).toHaveURL(/ref=gallery&scene=fantasy/);
  await page.reload();
  await expect(page.locator("#moon")).toHaveAttribute("data-world", "fantasy");
  await expect(page.getByLabel("Copy scene link")).toBeVisible();
  await page.getByLabel("Automatically switch scenes").click();
  await expect(page).toHaveURL(/in-motion\/?\?ref=gallery$/);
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
  await page.goto("/sites/in-motion/");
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
