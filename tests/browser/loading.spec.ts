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
  await expect(
    page.getByRole("link", { name: /Between Worlds/ }),
  ).toBeVisible();
});

test("the dashboard only loads works when opened", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (request) => {
    requested.push(new URL(request.url()).pathname);
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("link", { name: /Between Worlds/ }),
  ).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  const lead = page.locator(".featured-grid img").first();
  await expect(lead).toHaveAttribute("loading", "eager");
  await expect(lead).toHaveAttribute("fetchpriority", "high");
  await expect(lead).toHaveJSProperty("complete", true);
  expect(
    await lead.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
  expect(requested).toContainEqual(
    expect.stringMatching(/^\/previews\/\d+\/gallery\/in-motion\.webp$/),
  );
  expect(requested).not.toContain("/gallery/in-motion.webp");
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
  await page.getByLabel("Open gallery menu").click();
  await page.getByLabel("Next site: Phase Shift").click();
  await expect(
    page
      .frameLocator('iframe[title="Phase Shift"]:not([inert])')
      .getByRole("heading", { level: 1 }),
  ).toContainText("Phase Shift");
});

// Hold each work at the same readiness gate used by Noma while decoding its hero.
test("the loader waits 500 ms and stays for at least 300 ms only if shown", async ({
  page,
}) => {
  const start = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.route("**/works/*/index.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<div id="root" inert>Work</div>',
    }),
  );
  const loader = page.getByRole("status");
  const frame = (title: string) => page.locator(`iframe[title="${title}"]`);
  async function finish(title: string) {
    await frame(title)
      .contentFrame()
      .locator("#root")
      .evaluate((root) => {
        root.inert = false;
      });
  }
  async function expectReady(title: string) {
    const work = frame(title);
    await expect(work).toHaveJSProperty("inert", false);
    await expect(work).toHaveCSS("opacity", "1");
    await expect(loader).toHaveCount(0);
  }

  await page.goto("/sites/mae-lee/");
  await expect(page.getByLabel("Open gallery menu")).toBeVisible();
  await expect(loader).toHaveCount(0);
  await finish("Mae Lee");
  await page.clock.runFor(32);
  await expectReady("Mae Lee");

  await page.keyboard.press("ArrowRight");
  await expect(frame("Forma")).toHaveCount(1);
  await page.clock.runFor(499);
  await expect(frame("Mae Lee")).toHaveCSS("opacity", "1");
  await expect(frame("Mae Lee")).toHaveJSProperty("inert", true);
  await expect(frame("Forma")).toHaveCSS("opacity", "0");
  await expect(loader).toHaveCount(0);
  await finish("Forma");
  await page.clock.runFor(32);
  await expectReady("Forma");
  await expect(frame("Mae Lee")).toHaveCount(0);

  await page.keyboard.press("ArrowRight");
  await expect(frame("Kado")).toHaveCount(1);
  await page.clock.runFor(499);
  await expect(loader).toHaveCount(0);
  await page.clock.runFor(1);
  await expect(loader).toContainText("Kado");
  await expect(frame("Forma")).toHaveCount(0);
  // Ready at 550 ms. Only the remaining 250 ms of the minimum should elapse.
  await page.clock.runFor(50);
  await finish("Kado");
  await page.clock.runFor(249);
  await expect(loader).toBeVisible();
  await expect(frame("Kado")).toHaveJSProperty("inert", true);
  await page.clock.runFor(1);
  await expectReady("Kado");

  // A longer load has already satisfied the minimum.
  await page.keyboard.press("ArrowRight");
  await expect(frame("Little Planet")).toHaveCount(1);
  await page.clock.runFor(500);
  await expect(loader).toContainText("Little Planet");
  await page.clock.runFor(600);
  await finish("Little Planet");
  await page.clock.runFor(32);
  await expectReady("Little Planet");
  await page.clock.fastForward(12000);
  await expect(loader).toHaveCount(0);
});

test("abandoning a pending work cancels its loader and retry starts a fresh wait", async ({
  page,
}) => {
  const start = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  let attempts = 0;
  await page.route("**/works/*/index.html", (route) => {
    const retry = route.request().url().includes("/forma/") && ++attempts === 2;
    return route.fulfill({
      contentType: "text/html",
      body: retry ? "<h1>Ready</h1>" : '<div id="root" inert>Waiting</div>',
    });
  });
  await page.goto("/sites/mae-lee/");
  await expect(page.getByLabel("Open gallery menu")).toBeVisible();
  const loader = page.getByRole("status");
  await page.clock.runFor(400);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('iframe[title="Forma"]')).toHaveCount(1);
  await page.clock.runFor(150);
  await expect(loader).toHaveCount(0);
  await page.clock.fastForward(11850);
  await expect(loader).toContainText("Forma");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(loader).toHaveCount(0);
  await expect(page.frameLocator("iframe").getByRole("heading")).toHaveText(
    "Ready",
  );
  await page.clock.runFor(32);
  await expect(page.locator("iframe")).toHaveJSProperty("inert", false);
  await page.clock.fastForward(12000);
  await expect(loader).toHaveCount(0);
});
