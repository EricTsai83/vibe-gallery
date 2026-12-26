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

test("Noma shows the loading screen through startup and the first image", async ({
  page,
}) => {
  const script = Promise.withResolvers<void>();
  const photo = Promise.withResolvers<void>();
  await page.route("**/works/noma/assets/*.js", async (route) => {
    await script.promise;
    await route.continue();
  });
  await page.route(
    /\/works\/noma\/(optimized\/(?:room|portrait)-\d+\.avif|(?:room|portrait)\.webp)$/,
    async (route) => {
      await photo.promise;
      await route.continue();
    },
  );
  const loader = page.getByRole("status");
  const site = page.frameLocator("iframe");
  try {
    await page.goto("/sites/noma/", { waitUntil: "commit" });
    await expect(loader).toContainText("Noma");
    await expect(site.locator("#opening")).toBeVisible();
    script.resolve();
    await expect(site.locator("h1")).toContainText("Quiet");
    await expect(site.locator("#opening")).toBeVisible();
    await expect(loader).toBeVisible();
  } finally {
    script.resolve();
    photo.resolve();
  }
  await expect(loader).toBeHidden();
  await expect(site.locator("#opening")).toHaveCount(0);
  await expect(
    site.getByRole("button", { name: "View Moss lounge chair" }),
  ).toBeVisible();
});

test("Noma keeps the shop available if the room photo fails", async ({
  page,
}) => {
  await page.route(
    /\/works\/noma\/(optimized\/(?:room|portrait)-\d+\.avif|(?:room|portrait)\.webp)$/,
    (route) => route.abort(),
  );
  await page.goto("/sites/noma/");
  const site = page.frameLocator("iframe");
  await expect(site.locator(".photograph img")).toHaveAttribute(
    "src",
    "./0.webp",
  );
  await site.getByRole("button", { name: "View Moss lounge chair" }).click();
  await expect(site.getByRole("dialog")).toContainText("Add to bag");
});

test("Noma requests one hero, then the product grid on intent", async ({
  page,
}) => {
  const images: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/works/noma/") && request.resourceType() === "image") {
      images.push(path);
    }
  });
  await page.goto("/sites/noma/", { waitUntil: "networkidle" });
  const site = page.frameLocator("iframe");
  await expect(
    site.getByRole("button", { name: "View Moss lounge chair" }),
  ).toBeVisible();
  expect(images).toHaveLength(1);
  expect(images[0]).toMatch(/(room|portrait)-\d+\.avif$/);
  await site.getByText("Shop collection").focus();
  const grid = site.locator(".pieces .piece-overview");
  await expect(grid).toHaveCount(4);
  await grid.evaluateAll((nodes) =>
    Promise.all(nodes.map((node) => (node as HTMLImageElement).decode())),
  );
  expect(images).toHaveLength(5);
  expect(images.every((name) => name.endsWith(".avif"))).toBe(true);
});

test("Noma retries a failed AVIF request with the original WebP", async ({
  page,
}) => {
  await page.route("**/works/noma/optimized/*.avif", (route) => route.abort());
  await page.goto("/sites/noma/");
  const site = page.frameLocator("iframe");
  await expect(
    site.getByRole("button", { name: "View Moss lounge chair" }),
  ).toBeVisible();
  const hero = site.locator(".photograph img");
  await hero.evaluate((el) => (el as HTMLImageElement).decode());
  expect(
    await hero.evaluate((el) => (el as HTMLImageElement).currentSrc),
  ).toMatch(/(room|portrait)\.webp$/);
});

test("Noma goes straight from the interactive room into the collection", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/sites/noma/");
  const site = page.frameLocator("iframe");
  await expect(
    site.getByRole("button", { name: "View Moss lounge chair" }),
  ).toBeVisible();
  const room = site.locator(".hero");
  await room.evaluate((el) => window.scrollTo(0, el.clientHeight));
  await expect(room).not.toBeInViewport({ ratio: 0.05 });
  await expect(
    site.getByRole("heading", { name: /The pieces/ }),
  ).toBeInViewport();
  await expect(site.locator(".pieces .piece-overview")).toHaveCount(4);
  await room.evaluate(() => window.scrollTo(0, 0));
  await expect(room).toBeInViewport({ ratio: 0.99 });
  await expect(
    site.getByRole("button", { name: "View Moss lounge chair" }),
  ).toBeInViewport();
});

test("Noma loads 3D on demand and ignores a hover that ended during download", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The touch catalog uses static photos.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const moduleGate = Promise.withResolvers<void>();
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (
      /\/works\/noma\/(assets\/orbit-.*\.js|optimized\/.*-(grain|tones)\.webp)$/.test(
        path,
      )
    )
      requests.push(path);
  });
  await page.route("**/works/noma/assets/orbit-*.js", async (route) => {
    await moduleGate.promise;
    await route.continue();
  });
  await page.goto("/sites/noma/");
  const site = page.frameLocator("iframe");
  const grid = site.getByRole("region", { name: "Collection" });
  const chair = grid.getByRole("button", { name: /Moss lounge/ });
  const lamp = grid.getByRole("button", { name: /Cloud floor/ });
  try {
    // Clicking the hero link can leave the pointer over a card after scrolling.
    await site.getByText("Shop collection").press("Enter");
    await grid.getByRole("searchbox").hover();
    expect(requests).toEqual([]);
    await chair.hover();
    await expect.poll(() => requests.length).toBe(1);
    await grid.getByRole("searchbox").hover();
  } finally {
    moduleGate.resolve();
  }
  await lamp.hover();
  await expect(lamp.locator("canvas")).toHaveCSS("opacity", "1");
  expect(requests.filter((path) => path.includes("chair-"))).toHaveLength(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(lamp.locator("canvas")).toHaveCSS("opacity", "0");
  await lamp.click();
  await expect(site.getByRole("dialog")).toContainText("Cloud floor lamp");
});

test("Noma keeps product details available if the 3D module fails", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "The touch catalog uses static photos.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/works/noma/assets/orbit-*.js", (route) => route.abort());
  await page.goto("/sites/noma/");
  const site = page.frameLocator("iframe");
  await site.getByText("Shop collection").press("Enter");
  const card = site.locator(".pieces button").first();
  const failed = page.waitForEvent("requestfailed", (r) =>
    r.url().includes("/assets/orbit-"),
  );
  await card.hover();
  await failed;
  await expect(card.locator("canvas")).toHaveCSS("opacity", "0");
  await expect(card.locator(".piece-overview")).toBeVisible();
  await card.click();
  await expect(site.getByRole("dialog")).toContainText("Wool bouclé");
});
