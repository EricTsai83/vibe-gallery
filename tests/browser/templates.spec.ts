import { test, expect, type Locator, type Page } from "@playwright/test";
import { trails } from "../../sites/little-planet/src/trails";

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

test("Yuki Mori lets visitors switch the studio light and explore the collection", async ({
  page,
  isMobile,
}) => {
  await page.setViewportSize(
    isMobile ? { width: 375, height: 667 } : { width: 1366, height: 768 },
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  const site = await open(page, "yuki-mori");
  const light = site.getByRole("switch", { name: "Night in the studio" });
  const night = site.locator(".evening");
  const source = (selector: string) =>
    site.locator(selector).evaluate(async (image: HTMLImageElement) => {
      await image.decode();
      return new URL(image.currentSrc).pathname.split("/").pop();
    });
  const suffix = isMobile ? "-tall.webp" : ".webp";
  expect(await source(".scene picture:first-child img")).toBe(
    "studio" + suffix,
  );
  expect(await source(".evening img")).toBe("studio-night" + suffix);
  await expect(light).not.toBeChecked();
  await expect(night).toHaveCSS("opacity", "0");
  await light.click();
  await expect(light).toBeChecked();
  await expect(night).toHaveCSS("opacity", "1");
  await light.click();
  await expect(night).toHaveCSS("opacity", "0");
  const explore = site.getByRole("link", { name: "Explore my work" });
  await expect(explore).toBeInViewport({ ratio: 1 });
  if (isMobile) {
    await site.getByRole("button", { name: "Menu" }).tap();
    await site.getByRole("link", { name: "Work", exact: true }).tap();
    await expect(site.getByRole("navigation")).toBeHidden();
  } else {
    await explore.click();
  }
  await expect(
    site.getByRole("heading", { name: "Selected work" }),
  ).toBeInViewport();
  await site.getByRole("button", { name: /Roller Club/ }).click();
  await site.getByRole("button", { name: "Previous work" }).click();
  await expect(site.getByRole("dialog")).toHaveAccessibleName("Garden Friends");
  await site.getByRole("button", { name: "Next work" }).click();
  await expect(site.getByRole("dialog")).toHaveAccessibleName("Roller Club");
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

test("Mae Lee brings the disc forward and returns it with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const site = await open(page, "mae-lee");
  const disc = site.locator("#Album .disc");
  await site.getByRole("button", { name: "View disc" }).click();
  await expect(disc).toHaveCSS("z-index", "1");
  await expect(disc).toHaveCSS("animation-name", "none");
  await site.getByRole("button", { name: "View cover" }).press("Enter");
  await expect(disc).toHaveCSS("z-index", "auto");
});

test("Mae Lee keeps the CD inside until the sleeve is near the middle", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const site = await open(page, "mae-lee");
  const artwork = site.locator("#Album .package");
  const disc = artwork.locator(".disc");
  const scrollToPosition = (fraction: number) =>
    artwork.evaluate((element, position) => {
      const { top, height } = element.getBoundingClientRect();
      window.scrollBy({
        top: top + height / 2 - innerHeight * position,
        behavior: "instant",
      });
    }, fraction);

  await scrollToPosition(0.75);
  await expect(site.locator("#Album")).toHaveAttribute("data-arrived", "true");
  await expect(disc).toHaveCSS("animation-name", "none");
  await scrollToPosition(0.57);
  await expect(disc).toHaveCSS("animation-name", "eject");
  await scrollToPosition(0.8);
  await expect(disc).toHaveCSS("animation-name", "eject");
});

test("Mae Lee slides out the CD and spins it when a track opens", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const site = await open(page, "mae-lee");
  await site.getByRole("link", { name: "Explore the album" }).click();
  await expect(site.locator("#Album .disc")).toHaveCSS(
    "animation-name",
    "eject",
  );
  await site.locator("summary").first().click();
  await expect(site.locator("#Album .rotor")).toHaveAttribute(
    "style",
    /rotate\(360deg\)/,
  );
  await site.locator("summary").nth(1).click();
  await expect(site.locator("#Album .rotor")).toHaveAttribute(
    "style",
    /rotate\(720deg\)/,
  );
  await expect(site.locator("#Album details[open]")).toHaveCount(1);
});

test("Mae Lee opens the album notes and saves a concept photo", async ({
  page,
}) => {
  const site = await open(page, "mae-lee");
  await expect(site.locator(".hero img")).toHaveCount(1);
  await site.getByRole("link", { name: "Explore the album" }).click();
  await expect(site.locator("#Album")).toBeInViewport();
  const notes = site.locator("details").filter({ hasText: "Redline" });
  await notes.locator("summary").click();
  await expect(notes.locator("p")).toBeVisible();
  await site.getByRole("button", { name: "View Redline" }).click();
  const downloaded = page.waitForEvent("download");
  await site.getByRole("link", { name: "Save photo" }).click();
  expect((await downloaded).suggestedFilename()).toBe(
    "Mae-Lee-Air-Kiss-02.webp",
  );
});

test("Mae Lee opens concept photos and switches languages", async ({
  page,
}) => {
  const site = await open(page, "mae-lee");
  await site.getByRole("button", { name: "KR" }).click();
  await expect(site.locator("html")).toHaveAttribute("lang", "ko");
  await expect(
    site.getByRole("heading", { name: "콘셉트 포토" }),
  ).toBeVisible();
  await site.getByRole("button", { name: "사진 보기 Redline" }).click();
  const viewer = site.getByRole("dialog", { name: "사진" });
  await expect(viewer).toContainText("Redline");
  await viewer.getByRole("button", { name: "이전 사진" }).click();
  await expect(viewer).toContainText("Still / Moving");
  await viewer.getByRole("button", { name: "닫기" }).click();
  await site.getByRole("button", { name: "EN", exact: true }).click();
  await expect(site.locator("html")).toHaveAttribute("lang", "en");
});

test("Mae Lee filters concept photos and browses with arrow keys", async ({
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

test("Kado presents projects and the design journal in Japanese", async ({
  page,
}) => {
  const site = await open(page, "kado");
  await expect(site.locator(".engawa .house")).toBeVisible();
  await expect(site.locator("html")).toHaveAttribute("lang", "ja");
  await expect(site.locator("body")).not.toContainText(/[a-z]/i);
  await site.getByLabel("中庭の家を見る").click();
  const dialog = site.getByRole("dialog");
  await expect(dialog).toContainText("障子");
  await dialog.getByRole("button", { name: /次の作品/ }).click();
  await expect(dialog).toHaveAccessibleName("森の間");
  await dialog.getByRole("button", { name: "閉じる" }).click();
  await site.getByRole("link", { name: "設計日誌" }).click();
  await site.getByRole("button", { name: "模型室の影" }).click();
  await expect(dialog).toHaveAccessibleName("模型室の影");
  await expect(dialog).not.toContainText(/[a-z]/i);
});

test("Kado opens design notes independently and supports keyboard dismissal", async ({
  page,
}) => {
  const site = await open(page, "kado");
  const first = site.getByRole("button", { name: "敷地を読む" });
  const second = site.getByRole("button", { name: "模型で確かめる" });
  const panel = site.locator(".method-panel").first();
  await expect(panel).toHaveCSS("height", "0px");
  await first.click();
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  await second.click();
  await first.press("Space");
  await expect(first).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toHaveCSS("height", "0px");
  await expect(second).toHaveAttribute("aria-expanded", "true");
});

for (const edition of ["print", "shade"]) {
  test(`Kado opens Courtyard House from its ${edition} cover`, async ({
    page,
  }) => {
    await page.goto(`/works/kado/index.html?edition=${edition}`);
    const photo = page.locator(`.${edition} .house`);
    await expect(photo).toBeVisible();
    await photo.evaluate((image: HTMLImageElement) => image.decode());
    await photo.click();
    await expect(page.getByRole("dialog", { name: "中庭の家" })).toBeVisible();
  });
}

test("Little Planet animates the gulls and falls and keeps both sheep tappable", async ({
  page,
}) => {
  const site = await open(page, "little-planet");
  await site.getByText("Explore World").click();
  const pair = site.locator(".spot.sheep");
  await expect(pair).toHaveCount(2);
  const positions = () =>
    pair.evaluateAll((spots) =>
      spots.map((el) => el.getBoundingClientRect().x),
    );
  // In still mode both gulls start left of the sails. Track only that sky.
  const sky = () =>
    site.locator(".island canvas").evaluate((el: HTMLCanvasElement) => {
      const unit = el.width / 1254;
      const pixels = el
        .getContext("2d")!
        .getImageData(80 * unit, 110 * unit, 200 * unit, 240 * unit).data;
      return pixels.some((alpha, i) => i % 4 === 3 && alpha > 128);
    });
  await expect.poll(sky).toBe(true);
  // Sample inside the water column, away from the spray and the rainbow.
  const water = () =>
    site.locator(".island canvas").evaluate((el: HTMLCanvasElement) => {
      const unit = el.width / 1254;
      return Array.from(
        el.getContext("2d")!.getImageData(850 * unit, 844 * unit, 12, 12).data,
      );
    });
  const still = await water();
  const [start] = await positions();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(async () => (await positions())[0])
    .toBeGreaterThan(start + 8);
  await expect.poll(sky).toBe(false);
  expect(await water()).not.toEqual(still);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await site.getByLabel("Waterfall").click();
  const surge = await water();
  await expect(site.getByText(/cloud of spray/)).toBeVisible();
  await pair.last().click();
  await expect(site.getByText(/woolly gardeners/)).toBeVisible();
  await pair.first().click();
  await expect(site.getByText("2 / 6 visited")).toBeVisible();
  expect(await water()).not.toEqual(surge);
  // After a live preference change the falls should only redraw on input.
  const paused = await water();
  await site.locator(".island canvas").evaluate(() =>
    new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    ),
  );
  expect(await water()).toEqual(paused);
});

test("Little Planet uses weather controls and switches the cottage lights", async ({
  page,
  hasTouch,
}) => {
  const site = await open(page, "little-planet");
  await expect(site.getByRole("button", { name: "Rain cloud" })).toHaveCount(0);
  const sheep = site.getByLabel("Sheep");
  const layer = site.locator(".island canvas");
  const before = await layer.screenshot();
  await sheep.click();
  expect(await layer.screenshot()).not.toEqual(before);
  await site.getByText("Explore World").click();
  const rain = site.getByLabel("Toggle rain");
  if (hasTouch) await rain.tap();
  else await rain.click();
  await expect(rain).toHaveAttribute("aria-pressed", "true");
  await expect(site.locator(".rain")).toBeVisible();
  await rain.press("Space");
  await expect(site.getByText("0 / 6 visited")).toBeVisible();
  await sheep.press("Enter");
  await expect(site.getByText(/woolly gardeners/)).toBeVisible();
  await expect(site.getByText("1 / 6 visited")).toBeVisible();
  await expect(site.getByLabel("Toggle rain")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await site.getByLabel("Toggle night").click();
  // The kitchen pane brightens while the door and stonework stay intact.
  const light = () =>
    layer.evaluate((el: HTMLCanvasElement) => {
      const ctx = el.getContext("2d")!;
      const red = (x: number, y: number) =>
        ctx.getImageData((x * el.width) / 1254, (y * el.height) / 1254, 1, 1)
          .data[0];
      return { kitchen: red(876, 545), door: red(731, 550) };
    });
  await expect.poll(async () => (await light()).kitchen).toBeLessThan(65);
  const off = await light();
  await site.getByLabel("Cottage").click();
  await expect
    .poll(async () => (await light()).kitchen)
    .toBeGreaterThan(off.kitchen + 90);
  expect((await light()).door).toBe(off.door);
  await site.getByLabel("Cottage").click();
  await expect.poll(light).toEqual(off);
  await expect(site.getByText("2 / 6 visited")).toBeVisible();
  await site.getByLabel("Waterfall").click();
  await site.getByLabel("Windmill").click();
  await site.getByRole("button", { name: "Oak" }).click();
  await site.getByRole("button", { name: "Daisies" }).click();
  await expect(site.getByText("Rainbow unlocked!")).toBeVisible();
  await site.getByText("Play a game").click();
  await expect(site.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
});

async function startTrail(
  page: Page,
  activate: (button: Locator) => Promise<void>,
) {
  const site = await open(page, "little-planet");
  const target = (name: string) =>
    site.getByRole("button", { name, exact: true });
  await activate(target("Play"));
  const clue = site.locator(".guide p");
  const progress = site.getByRole("progressbar");
  const currentStep = async () => {
    const text = await clue.textContent();
    const step = trails.flat().find((step) => step.clue === text);
    if (!step) throw new Error(`Unknown clue "${text}"`);
    return step;
  };
  const setSky = async (name: "night" | "rain", on?: boolean) => {
    if (on === undefined) return;
    const toggle = target("Toggle " + name);
    if ((await toggle.getAttribute("aria-pressed")) !== String(on)) {
      await activate(toggle);
      await expect(toggle).toHaveAttribute("aria-pressed", String(on));
    }
  };
  const solve = async () => {
    const step = await currentStep();
    await test.step(`Solve the clue for ${step.place}`, async () => {
      await setSky("night", step.sky.night);
      await setSky("rain", step.sky.rain);
      await activate(target(step.place));
    });
  };
  return { site, target, clue, progress, currentStep, setSky, solve };
}

test("Little Planet keeps targets hidden and restarts only the missed pair", async ({
  page,
  hasTouch,
  browserName,
}) => {
  test.slow(
    browserName === "webkit",
    "WebKit waits for the island to settle between taps and weather changes",
  );
  const activate = (button: Locator) =>
    hasTouch ? button.tap() : button.click();
  const { site, target, progress, currentStep, setSky, solve } =
    await startTrail(page, activate);
  const step = await currentStep();
  await activate(target("Show hint"));
  await expect(site.getByText(step.hint)).toBeVisible();
  await expect(
    site.locator(".marker, .place-name, .spot svg, .spot[data-highlight=true]"),
  ).toHaveCount(0);
  await activate(target("Hide hint"));
  if (step.sky.night !== undefined) await setSky("night", !step.sky.night);
  else await setSky("rain", !step.sky.rain);
  await activate(target(step.place));
  await expect(site.getByText(/Right place/)).toBeVisible();
  await expect(progress).toHaveAttribute("aria-valuenow", "0");

  for (let i = 1; i <= 3; i++) {
    await solve();
    await expect(progress).toHaveAttribute("aria-valuenow", String(i));
  }
  const wrong = (await currentStep()).place === "Sheep" ? "Cottage" : "Sheep";
  await activate(target(wrong));
  await expect(progress).toHaveAttribute("aria-valuenow", "2");
  await expect(site.getByText(/Wrong turn/)).toBeVisible();
  await solve();
  await expect(progress).toHaveAttribute("aria-valuenow", "3");
});

test("Little Planet supports all eight clues and replay by keyboard", async ({
  page,
}) => {
  const { site, clue, progress, solve } = await startTrail(page, (button) =>
    button.press("Enter"),
  );
  const first = await clue.innerText();
  for (let index = 0; index < 8; index++) {
    await expect(progress).toHaveAttribute("aria-valuenow", String(index));
    await solve();
  }
  await expect(site.getByText("All found!")).toBeVisible();
  await site.getByRole("button", { name: "Play again" }).press("Enter");
  await expect(progress).toHaveAttribute("aria-valuenow", "0");
  await expect(clue).not.toHaveText(first);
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
  await site.getByRole("button", { name: "View Cloud floor lamp" }).click();
  await expect(site.getByRole("dialog")).toContainText("Cloud floor lamp");
  await page.keyboard.press("Escape");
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
