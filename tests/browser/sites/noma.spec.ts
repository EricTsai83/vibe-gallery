import { expect, test } from "@playwright/test";
import { open } from "../open-site";

// Headless Chromium hides scrollbars by default, masking layout shifts on dialog open.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

test("Noma filters, persists the bag and checks out locally", async ({
  page,
}) => {
  const site = await open(page, "noma");
  const menu = site.getByRole("button", { name: "Menu", exact: true });
  await expect(
    site.getByRole("button", { name: "View Moss lounge chair" }),
  ).toBeVisible();
  if (await menu.isVisible()) await menu.click();
  await site
    .getByRole("navigation")
    .getByRole("link", { name: "Shop", exact: true })
    .click();
  await expect(site.locator("#shop sup")).toHaveText("(04)");
  await site.getByRole("button", { name: "Seating" }).click();
  await expect(site.locator("#shop sup")).toHaveText("(02)");
  await expect(site.getByRole("heading", { level: 3 })).toHaveCount(2);
  await site
    .getByRole("region", { name: "Collection" })
    .getByRole("button", { name: /Moss lounge/ })
    .click();
  await site.getByText(/Add to bag/).click();
  await site.getByLabel(/Add one Moss/).click();
  await expect(site.getByRole("dialog")).toContainText("$2,560");
  await page.reload();
  await site.getByLabel("Shopping bag, 2").click();
  await site.getByLabel(/Remove one/).click();
  await site.getByText("Checkout").click();
  await site.getByText("Confirm demo order").click();
  await expect(site.getByRole("dialog")).toContainText("No order was placed");
});

test("Noma orbits the furniture in place and leaves touch navigation intact", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const site = await open(page, "noma");
  await site.getByText("Shop collection").press("Enter");
  const grid = site.getByRole("region", { name: "Collection" });
  const chair = grid.getByRole("button", { name: /Moss lounge chair/ });
  const canvas = chair.locator("canvas");
  const note = chair.locator(".material-note");
  await expect(grid.locator(".product-photo svg")).toHaveCount(0);
  if (isMobile) {
    await expect(note).toBeHidden();
    await expect
      .poll(() =>
        chair
          .locator(".piece-overview")
          .evaluate((img: HTMLImageElement) => img.currentSrc),
      )
      .toMatch(/0-\d+\.avif$/);
    await chair.tap();
    await expect(canvas).toHaveCSS("opacity", "0");
  } else {
    await grid.getByRole("searchbox").hover();
    await expect(note).toHaveCSS("opacity", "0");
    const photo = chair.locator(".product-photo");
    const initial = await photo.boundingBox();
    await expect
      .poll(() =>
        chair
          .locator(".piece-overview")
          .evaluate((img: HTMLImageElement) => img.currentSrc),
      )
      .toMatch(/chair-still\.avif$/);
    await canvas.evaluate((node: HTMLCanvasElement) => {
      // Record the handoff itself, even if Playwright misses the first frame.
      const observer = new MutationObserver(() => {
        if (!node.style.opacity) return;
        node.dataset.firstOpacity = node.style.opacity;
        // At the initial angle the back and seat overlap here. A missed
        // intersection lets the bright studio wall show through the wool.
        const gl = node.getContext("webgl2")!;
        const width = Math.floor(node.width * 0.07);
        const height = Math.floor(node.height * 0.04);
        const pixels = new Uint8Array(width * height * 4);
        gl.readPixels(
          Math.floor(node.width * 0.49),
          Math.floor(node.height * 0.545),
          width,
          height,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels,
        );
        node.dataset.firstSample = pixels.slice(0, 64).join(",");
        node.dataset.gap = String(
          pixels.some((value, i) => i % 4 === 2 && value > 135),
        );
        observer.disconnect();
      });
      observer.observe(node, { attributes: true, attributeFilter: ["style"] });
    });
    await chair.hover();
    await expect(canvas).toHaveCSS("opacity", "1");
    await expect(canvas).toHaveAttribute("data-first-opacity", "1");
    await expect(canvas).toHaveAttribute("data-gap", "false");
    await expect(note).toHaveText("Wool bouclé");
    // The camera continues moving after the canvas appears.
    await expect
      .poll(() =>
        canvas.evaluate((node: HTMLCanvasElement) => {
          const gl = node.getContext("webgl2")!;
          const pixels = new Uint8Array(64);
          gl.readPixels(
            Math.floor(node.width * 0.49),
            Math.floor(node.height * 0.545),
            16,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixels,
          );
          return pixels.join(",") !== node.dataset.firstSample;
        }),
      )
      .toBe(true);
    expect(await photo.boundingBox()).toEqual(initial);
    // Drag across the model and back. The poster must not take over the
    // pointer, and releasing on the same button must not open the dialog.
    await photo.evaluate((el) => {
      el.addEventListener("dragstart", () => el.setAttribute("data-drag", "1"));
    });
    await photo.hover();
    const { x, y, width, height } = (await photo.boundingBox())!;
    await page.mouse.down();
    await page.mouse.move(x + width * 0.8, y + height / 2, { steps: 5 });
    await page.mouse.move(x + width / 2, y + height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(photo).not.toHaveAttribute("data-drag", "1");
    await expect(site.getByRole("dialog")).toHaveCount(0);
    await expect(canvas).toHaveCSS("opacity", "1");
    await grid.getByRole("button", { name: /Oval coffee table/ }).hover();
    await expect(canvas).toHaveCSS("opacity", "0");
    await expect(note).toHaveCSS("opacity", "0");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await grid.getByRole("searchbox").focus();
    await page.keyboard.press("Tab");
    await expect(note).toHaveCSS("opacity", "1");
    await expect(canvas).toHaveCSS("opacity", "0");
    await page.keyboard.press("Enter");
  }
  const dialog = site.getByRole("dialog", { name: "Moss lounge chair" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Close").click();
});

test("Noma keeps the catalog usable without WebGL", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (kind: string, ...args: unknown[]) {
        return kind === "webgl2"
          ? null
          : Reflect.apply(getContext, this, [kind, ...args]);
      },
    });
  });
  const site = await open(page, "noma");
  await site.getByText("Shop collection").click();
  const lamp = site
    .getByRole("region", { name: "Collection" })
    .getByRole("button", { name: /Cloud floor lamp/ });
  await lamp.hover();
  await expect(lamp.locator("canvas")).toHaveCSS("opacity", "0");
  await expect(lamp.locator(".piece-overview")).toBeVisible();
  await lamp.click();
  await expect(
    site.getByRole("dialog", { name: "Cloud floor lamp" }),
  ).toBeVisible();
});

test("Noma pairs each studio material with its own piece", async ({ page }) => {
  const site = await open(page, "noma");
  const studio = site.getByRole("region", { name: "Noma studio" });
  const menu = site.getByRole("button", { name: "Menu", exact: true });
  if (await menu.isVisible()) await menu.click();
  await site.getByRole("link", { name: "Studio" }).click();
  await expect(studio).toBeInViewport();
  for (const [sample, piece] of [
    ["Wool bouclé", "Moss lounge chair"],
    ["White oak", "Oval coffee table"],
    ["Oatmeal linen", "Dune sofa"],
  ]) {
    const swatch = studio.getByRole("button", { name: sample });
    await swatch.click();
    await expect(swatch).toHaveAttribute("aria-pressed", "true");
    await studio.getByRole("button", { name: "Explore " + piece }).click();
    const card = site.getByRole("dialog", { name: piece });
    await expect(card).toBeVisible();
    await card.getByLabel("Close").click();
  }
  await studio.getByText("From the journal").click();
  await expect(site.getByRole("dialog", { name: "Journal" })).toBeVisible();
});

test("Noma keeps the room interactive without a timeline", async ({ page }) => {
  const site = await open(page, "noma");
  await expect(
    site.getByRole("button", { name: "View Moss lounge chair" }),
  ).toBeVisible();
  await expect(site.locator(".hero input[type=range],.hero time")).toHaveCount(
    0,
  );
  await expect(
    site.getByRole("button", { name: /play daylight/i }),
  ).toHaveCount(0);
  const room = site.locator(".hero");
  const initial = await room.boundingBox();
  await site.getByRole("button", { name: "View Cloud floor lamp" }).click();
  await expect(site.getByRole("dialog")).toContainText("Cloud floor lamp");
  expect(await room.boundingBox()).toEqual(initial);
  await page.keyboard.press("Escape");
  await expect(site.getByRole("dialog")).toHaveCount(0);
  expect(await room.boundingBox()).toEqual(initial);
  const sofa = site.getByRole("button", { name: "View Dune sofa" });
  await sofa.press("Enter");
  await expect(site.getByRole("dialog")).toContainText("Dune sofa");
});

test("Noma traces only the furniture, cancels drags and opens a card on release", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const site = await open(page, "noma");
  const chair = site.getByRole("button", { name: "View Moss lounge chair" });
  const rim = site.locator(".rim").first();
  await expect(chair).toBeVisible();
  await expect(rim).toHaveCSS("opacity", "0");
  const dialog = site.getByRole("dialog");
  const table = site.getByRole("button", { name: "View Oval coffee table" });
  const box = (await table.boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.click(x, box.y + box.height * 0.8);
  await expect(dialog).toHaveCount(0);
  await chair.hover();
  await page.mouse.down();
  await expect(rim).toHaveCSS("opacity", "0.88");
  await expect(dialog).toHaveCount(0);
  await page.mouse.move(x, box.y + box.height * 0.8, { steps: 8 });
  await page.mouse.up();
  await expect(rim).toHaveCSS("opacity", "0");
  await expect(dialog).toHaveCount(0);
  if (isMobile) await chair.tap();
  else {
    await chair.hover();
    await expect(rim).toHaveCSS("opacity", "0.88");
    await page.mouse.down();
    await expect(dialog).toHaveCount(0);
    await page.mouse.up();
  }
  await expect(dialog).toContainText("Moss lounge chair");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.mouse.click(x, box.y + box.height * 0.16);
  await expect(dialog).toContainText("Oval coffee table");
  await dialog.getByRole("button", { name: /Add to bag/ }).click();
  await expect(dialog).toContainText("Oval coffee table");
  await expect(dialog).toContainText("Checkout");
});

test("Noma keeps valid saved items and can reset an empty search", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (location.pathname.includes("/works/noma/"))
      localStorage.setItem(
        "noma:cart",
        JSON.stringify({
          "Moss lounge chair": 2,
          oval: -1,
          dune: "3",
          unknown: 4,
        }),
      );
  });
  const site = await open(page, "noma");
  await site.getByLabel("Shopping bag, 2").click();
  const bag = site.getByRole("dialog");
  await expect(bag.locator(".bag-row")).toHaveCount(1);
  await expect(bag).toContainText("$2,560");
  expect(
    await bag.evaluate(() => JSON.parse(localStorage.getItem("noma:cart")!)),
  ).toEqual({ moss: 2 });
  await bag.getByRole("button", { name: "Close", exact: true }).click();
  await site.getByText("Shop collection").click();
  const search = site.getByRole("searchbox", { name: "Search furniture" });
  await search.fill("zz-no-results");
  await expect(site.getByText("No matching pieces")).toBeVisible();
  await site.getByRole("button", { name: "Clear filters" }).click();
  await expect(search).toHaveValue("");
  await expect(site.locator(".pieces button")).toHaveCount(4);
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
