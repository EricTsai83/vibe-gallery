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

test("Poppiq clinks on entry, settles and only replays on demand", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const site = await open(page, "poppiq");
  const cans = site.getByRole("button", { name: "Pop the bubbles" });
  const bubble = cans.locator(".droplet").first();
  const animations = () =>
    cans.evaluate((el) => el.getAnimations({ subtree: true }).length);
  await expect(cans).toBeVisible();
  // Start paused so even a slow runner can inspect the 28 ms contact flash.
  const pause = await cans.evaluateHandle((stage) => {
    const style = stage.ownerDocument.createElement("style");
    style.textContent =
      ".splash *, .splash *::after { animation-play-state: paused !important }";
    stage.ownerDocument.head.append(style);
    return style;
  });
  // Enabling motion also opts into loading and decoding the water atlas.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(cans).toHaveAttribute("data-clinking", "true");
  await expect(cans).toHaveAttribute("data-spray", "true");
  const timing = await cans.evaluate((stage) => {
    const active = stage.getAnimations({ subtree: true });
    const named = (name: string) =>
      active.filter(
        (a) => a instanceof CSSAnimation && a.animationName === name,
      );
    const spark = named("spark")[0].effect!.getTiming().delay!;
    const bounds = stage.getBoundingClientRect();
    // Sample both sides of the flash. Even a two-frame hold should fail.
    const approaches = named("cheers").map((animation) => {
      const target = (animation.effect as KeyframeEffect).target!;
      const previous = animation.currentTime;
      const distances = [
        0,
        spark / 2,
        spark - 16,
        spark,
        spark + 16,
        spark + 176,
        1500,
      ].map((time) => {
        animation.currentTime = time;
        const can = target.getBoundingClientRect();
        return Math.abs(can.x + can.width / 2 - (bounds.x + bounds.width / 2));
      });
      animation.currentTime = previous;
      return distances;
    });
    const flights = named("toss").map((a) => a.effect!.getTiming().duration);
    const sheet = named("splash-out")[0];
    const column = named("splash-column")[0];
    const atlas = stage.querySelector<HTMLImageElement>(".impact img")!;
    const frame = atlas.parentElement!.getBoundingClientRect();
    const hero = stage.parentElement!.getBoundingClientRect();
    // Measure visible water in the clipped frame, including the falling spray.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 100;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const waterShape = (elapsed: number, clipToHero = false) => {
      const time = (sheet.effect!.getTiming().delay ?? 0) + elapsed;
      sheet.currentTime = column.currentTime = time;
      const rect = atlas.getBoundingClientRect();
      ctx.clearRect(0, 0, 100, 100);
      ctx.drawImage(
        atlas,
        ((rect.x - frame.x) * 100) / frame.width,
        ((rect.y - frame.y) * 100) / frame.height,
        (rect.width * 100) / frame.width,
        (rect.height * 100) / frame.height,
      );
      const pixels = ctx.getImageData(0, 0, 100, 100).data;
      // Weight by opacity so a single high droplet can't mask the descent.
      let total = 0;
      let weightedY = 0;
      let spread = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        const y = Math.floor(i / (4 * canvas.width));
        if (
          clipToHero &&
          frame.y + (y * frame.height) / canvas.height >= hero.bottom
        )
          break;
        total += pixels[i];
        weightedY += pixels[i] * y;
        const x = Math.floor(i / 4) % canvas.width;
        spread += pixels[i] * Math.abs(x - canvas.width / 2);
      }
      return { y: weightedY / total, spread: spread / total, total };
    };
    const previous = sheet.currentTime;
    const preflight = waterShape(-100).total;
    const waterLead = spark - sheet.effect!.getTiming().delay!;
    const beforeContact = waterShape(waterLead - 1, true).total;
    const [start, peak, fall] = [45, 330, 680].map((time) => waterShape(time));
    sheet.currentTime = column.currentTime = previous;
    const drop = stage.querySelector<HTMLElement>(".droplet")!;
    return {
      approaches,
      spark,
      flights,
      preflight,
      waterLead,
      beforeContact,
      aspect: frame.width / frame.height,
      start,
      peak,
      fall,
      centerOffset: frame.x + frame.width / 2 - (bounds.x + bounds.width / 2),
      sourceBelowHero: frame.bottom - hero.bottom,
      dropBelowHero: drop.getBoundingClientRect().top - hero.bottom,
    };
  });
  await pause.evaluate((style) => style.remove());
  expect(timing.spark).toBeLessThan(500);
  expect(timing.waterLead).toBeGreaterThanOrEqual(0);
  expect(timing.waterLead).toBeLessThan(100);
  expect(timing.preflight).toBe(0);
  expect(timing.beforeContact).toBe(0);
  expect(timing.aspect).toBeCloseTo(560 / 756, 2);
  expect(Math.abs(timing.centerOffset)).toBeLessThan(1);
  expect(timing.sourceBelowHero).toBeGreaterThan(0);
  expect(timing.dropBelowHero).toBeGreaterThan(0);
  expect(timing.start.y).toBeGreaterThan(80);
  expect(timing.start.spread).toBeLessThan(4);
  expect(timing.peak.spread).toBeGreaterThan(12);
  expect(timing.peak.y).toBeLessThan(65);
  expect(timing.fall.y).toBeGreaterThan(timing.peak.y + 5);
  expect(timing.approaches).toHaveLength(2);
  for (const [
    entry,
    mid,
    before,
    contact,
    after,
    recoil,
    rest,
  ] of timing.approaches) {
    expect(entry).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(before);
    expect(mid - contact).toBeGreaterThan(entry - mid);
    expect(before).toBeGreaterThan(contact);
    expect(after).toBeGreaterThan(contact);
    expect(after - contact).toBeLessThan(before - contact);
    // Damping must not pull either can back across its point of impact.
    expect(recoil).toBeGreaterThan(rest);
    expect(recoil - rest).toBeLessThan(0.6 * (recoil - contact));
  }
  expect(new Set(timing.flights).size).toBe(4);
  await expect(cans).toHaveAttribute("data-clinking", "false");
  await expect.poll(animations).toBe(0);

  await cans.click();
  await expect(cans).toHaveAttribute("data-clinking", "true");
  await expect(bubble).toHaveCSS("opacity", "1");
  await expect.poll(animations).toBe(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(animations).toBe(0);
  await cans.press("Enter");
  await expect(bubble).toHaveCSS("opacity", "0");
  await expect(cans.locator(".impact img")).toBeHidden();
  await cans.press("Enter");
  await expect(bubble).toHaveCSS("opacity", "1");
  await expect(cans.locator(".impact img")).toBeVisible();
  await expect(site.getByRole("link", { name: "Shop Now" })).toBeInViewport();
});

test("Poppiq defers the water atlas until requested with reduced motion", async ({
  page,
}) => {
  const spray: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/splash/spray.webp")) spray.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const site = await open(page, "poppiq");
  const cans = site.getByRole("button", { name: "Pop the bubbles" });
  await expect(cans).toBeVisible();
  expect(spray).toHaveLength(0);
  await cans.press("Enter");
  const sheet = cans.locator(".impact img");
  await expect(sheet).toBeVisible();
  await expect
    .poll(() => sheet.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await cans.press("Enter");
  await expect(sheet).toBeHidden();
  expect(spray).toHaveLength(1);
  expect(
    await cans.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
});

test("Poppiq keeps the shop usable when the splash cannot load", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/splash/spray.webp", (route) => route.abort());
  const site = await open(page, "poppiq");
  const cans = site.getByRole("button", { name: "Pop the bubbles" });
  await expect(cans).toHaveAttribute("data-clinking", "true");
  await expect(cans.locator(".impact img")).toBeHidden();
  await expect(cans.locator(".can img").first()).toBeVisible();
  await site.getByLabel("Search flavors").click();
  await expect(site.getByRole("searchbox")).toBeVisible();
});

test("Poppiq persists favorites and valid bag entries through demo checkout", async ({
  page,
}) => {
  const site = await open(page, "poppiq");
  await site.locator("body").evaluate(() => {
    localStorage.setItem(
      "poppiq:cart",
      JSON.stringify({ Strawberry: 2, Grape: -1, Lime: "2", unknown: 4 }),
    );
    localStorage.setItem("poppiq:favorite", "Strawberry");
  });
  await page.reload();
  await site.getByLabel("My favorites").click();
  const dialog = site.getByRole("dialog");
  await dialog.getByRole("button", { name: /Strawberry/ }).click();
  await dialog.getByText("Remove favorite").click();
  await dialog.getByText(/Add to bag/).click();
  await expect(dialog).toContainText("$54");
  await dialog.getByLabel("Remove one Strawberry").click();
  await dialog.getByText("Checkout").click();
  await expect(dialog).toContainText("$36");
  await dialog.getByText("Edit bag").click();
  await dialog.getByLabel("Add one Strawberry").click();
  await dialog.getByText("Checkout").click();
  await dialog.getByText("Confirm demo order").click();
  await expect(dialog).toContainText("No order was placed");
  await page.reload();
  await expect(site.getByLabel("Shopping bag, 0")).toBeVisible();
  await site.getByLabel("My favorites").click();
  await expect(dialog.getByText("Choose a flavor")).toBeVisible();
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
