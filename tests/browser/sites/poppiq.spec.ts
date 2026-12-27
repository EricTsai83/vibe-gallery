import { expect, test } from "@playwright/test";
import { open } from "../open-site";

test("Poppiq fits the cans and Shop Now link on the opening screen", async ({
  page,
}, testInfo) => {
  const sizes =
    testInfo.project.name === "mobile"
      ? [
          [390, 844],
          [375, 600],
          [667, 375],
          [844, 390],
        ]
      : [
          [1860, 999],
          [1440, 650],
          [1440, 900],
          [600, 800],
        ];
  const site = await open(page, "poppiq");
  const shop = site.getByRole("link", { name: "Shop Now" });
  const cans = site.locator(".can img");
  await expect(cans).toHaveCount(2);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect(site.locator(".soda")).toBeInViewport({ ratio: 1 });
    await expect(shop).toBeInViewport({ ratio: 1 });
    for (const can of await cans.all()) {
      await expect(can).toBeInViewport({ ratio: 1 });
    }
  }
});

test("Poppiq loads the shop photos when visitors leave the hero", async ({
  page,
}) => {
  const site = await open(page, "poppiq");
  const first = site.locator(".flavor-card img").first();
  const story = site.locator("#story img");
  await expect(first).not.toHaveAttribute("src");
  await expect(story).not.toHaveAttribute("src");
  await story.scrollIntoViewIfNeeded();
  for (const photo of [story, first]) {
    await expect
      .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
  }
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

  // Polling can miss the short fully opaque interval on a slow WebKit runner.
  await pause.evaluate((style) => style.ownerDocument.head.append(style));
  await cans.click();
  await expect(cans).toHaveAttribute("data-clinking", "true");
  await bubble.evaluate((drop) => {
    const spray = drop
      .getAnimations()
      .find((a) => a instanceof CSSAnimation && a.animationName === "spray");
    if (!spray?.effect) throw new Error("Missing droplet spray on replay");
    const { delay = 0, duration } = spray.effect.getComputedTiming();
    spray.currentTime = delay + Number(duration) / 2;
  });
  await expect(bubble).toHaveCSS("opacity", "1");
  await pause.evaluate((style) => style.remove());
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
  isMobile,
}) => {
  const spray: string[] = [];
  page.on("request", (request) => {
    if (/\/splash\/spray(-small)?\.webp$/.test(request.url()))
      spray.push(request.url());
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
  expect(spray[0]).toContain(isMobile ? "/spray-small.webp" : "/spray.webp");
  expect(
    await cans.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
});

test("Poppiq keeps the shop usable when the splash cannot load", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/splash/spray*", (route) => route.abort());
  const site = await open(page, "poppiq");
  const cans = site.getByRole("button", { name: "Pop the bubbles" });
  await expect(cans).toHaveAttribute("data-clinking", "true");
  await expect(cans.locator(".impact img")).toBeHidden();
  await expect(cans.locator(".can img").first()).toBeVisible();
  await site.getByLabel("Search flavors").click();
  await expect(site.getByRole("searchbox")).toBeVisible();
});

test("Poppiq animates flavor cards on hover and focus unless motion is reduced", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const site = await open(page, "poppiq");
  const lime = site.getByRole("button", { name: /Lime/ });
  if (isMobile) {
    await lime.tap();
  } else {
    const orange = site.getByRole("button", { name: /Blood Orange/ });
    const photo = orange.locator("img").first();
    await orange.hover();
    await expect(photo).not.toHaveCSS("transform", "none");
    await lime.hover();
    await expect(photo).toHaveCSS("transform", "none");
    await site.getByText("Pick your pop!").hover();
    await lime.press("Shift+Tab");
    await expect(orange).toBeFocused();
    await expect(photo).not.toHaveCSS("transform", "none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(photo).toHaveCSS("transform", "none");
    await lime.click();
  }
  await expect(site.getByRole("dialog", { name: "Lime" })).toBeVisible();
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
