import { expect, test, type Page } from "@playwright/test";

// Advancing the virtual clock still paints every requested canvas frame.
// Linux WebKit can take over 30 seconds to rasterize the long street sequence.
test.beforeEach(({ browserName }) => {
  if (browserName === "webkit") test.setTimeout(180_000);
});

// Jump one animation frame at a time, independently of the host display.
// Keep each step below the painting's long-frame clamp.
async function step(page: Page, ms: number) {
  while (ms > 0) {
    const delta = Math.min(80, ms);
    await page.clock.fastForward(delta);
    ms -= delta;
  }
}

async function openStory(page: Page) {
  const start = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.goto("/sites/between-worlds/");
  await expect(page.locator("#pigment")).toBeVisible();
  await step(page, 40);
}

// The lake can start before later scenes have decoded. Advance the virtual
// animation clock only once the selected destination is ready to paint.
async function selectScene(page: Page, key: string) {
  await page.keyboard.press(key);
  await expect(page.locator("#moon")).toHaveAttribute("aria-busy", "false");
}

async function sample(page: Page) {
  return page.locator("#air").evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d")!;
    return Array.from(ctx.getImageData(830, 320, 380, 400).data)
      .filter((_, i) => i % 997 === 0);
  });
}

test("the lake starts while the forest loads and a newer selection wins", async ({ page }) => {
  const forest = Promise.withResolvers<void>();
  await page.route("**/stag.webp", async route => {
    await forest.promise;
    await route.continue();
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStory(page);
  const story = page.locator("#moon");
  await page.keyboard.press("3");
  await expect(story).toHaveAttribute("aria-busy", "true");
  await expect(page).toHaveURL(/scene=fantasy/);
  await selectScene(page, "2");
  forest.resolve();
  await page.locator('[data-sprite="broadside"]').evaluate((im: HTMLImageElement) => im.decode());
  await step(page, 320);
  await expect(story).toHaveAttribute("data-tone", "tech");
  await expect(page).toHaveURL(/scene=tech/);
});

test("pause freezes a cut and the last queued choice follows the landing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openStory(page);
  const story = page.locator("#moon");
  await selectScene(page, "2");
  await expect(story).toHaveAttribute("data-world", "tech");
  await expect(story).toContainText("Scene 01");
  await step(page, 1040);
  await page.locator("#motion").dispatchEvent("click");
  await expect(page.locator("#motion")).toHaveText("Play");
  const before = await sample(page);
  await step(page, 400);
  expect(await sample(page)).toEqual(before);
  await page.locator("#motion").dispatchEvent("click");
  await step(page, 400);
  await expect(story).toHaveAttribute("data-tone", "tech");
  expect(await sample(page)).not.toEqual(before);
  await page.keyboard.press("1");
  await selectScene(page, "3");
  await expect(story).toHaveAttribute("data-world", "fantasy");
  await expect(page).toHaveURL(/scene=fantasy/);
  await step(page, 1600);
  await expect(story).toHaveAttribute("data-tone", "tech");
  await step(page, 960);
  await expect(story).toHaveAttribute("data-tone", "fantasy");
  await expect(story).toContainText("Scene 03");
});

test("reduced motion blends complete stills without an airborne pose", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStory(page);
  await expect(page.locator("#motion")).toHaveText("Play");
  await selectScene(page, "3");
  await step(page, 160);
  // The character is baked into each plate throughout the dissolve.
  expect((await sample(page)).every(value => value === 0)).toBe(true);
  await step(page, 160);
  const settled = await sample(page);
  expect(settled.some(value => value !== 0)).toBe(true);
  await step(page, 400);
  expect(await sample(page)).toEqual(settled);
  await expect(page.locator("#moon")).toContainText("a white stag");
});

test("the runner rises with each stride and reaches the stag without a canoe", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openStory(page);
  await selectScene(page, "2");
  await step(page, 2560);

  // Observe every paint, since a single screenshot can miss an intermittent
  // sprite. Measure the head in painting units, independent of viewport size.
  const paints = await page.evaluateHandle(() => {
    const air = document.querySelector<HTMLCanvasElement>("#air")!;
    const ctx = air.getContext("2d")!;
    const samples = { head: [] as number[], canoe: 0, stag: 0 };
    ctx.drawImage = new Proxy(ctx.drawImage, {
      apply(draw, owner, args) {
        const sprite = args[0].dataset?.sprite;
        if (sprite === "canoe") samples.canoe++;
        if (sprite === "broadside") samples.stag++;
        if (sprite === "crew") {
          const point = ctx.getTransform().transformPoint(new DOMPoint(510, 120));
          samples.head.push(point.y * 585 / air.height);
        }
        return Reflect.apply(draw, owner, args);
      },
    });
    return samples;
  });

  // Measure consecutive steps without assuming a particular starting
  // foot. A larger screen Y marks the bottom of the landing.
  const interval = 25;
  for (let i = 0; i < 64; i++) await step(page, interval);
  const heights = await paints.evaluate(data => data.head.splice(0));
  const landings = heights.flatMap((y, i) =>
    y > heights[i - 1] && y >= heights[i + 1] ? [i] : [],
  );
  expect(landings.length).toBeGreaterThanOrEqual(4);
  for (let i = 1; i < landings.length; i++) {
    const start = landings[i - 1], end = landings[i];
    const duration = (end - start) * interval;
    expect(duration).toBeGreaterThanOrEqual(325);
    expect(duration).toBeLessThanOrEqual(400);
    const arc = heights.slice(start, end);
    const travel = heights[start] - Math.min(...arc);
    // A visible rise without the deep squat or a sudden snap on landing.
    expect(travel).toBeGreaterThan(7.5);
    expect(travel).toBeLessThan(11);
    for (let j = start; j < end; j++) {
      expect(Math.abs(heights[j + 1] - heights[j])).toBeLessThan(3);
    }
  }
  await selectScene(page, "3");
  await step(page, 2480);
  const { canoe, stag } = await paints.jsonValue();
  expect(stag).toBeGreaterThan(0);
  expect(canoe).toBe(0);
});

test("the skyline and both rows of shops keep advancing on a long run", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openStory(page);
  await selectScene(page, "2");
  await step(page, 15600);

  // Sample the two shop rows and the distant tower on the background
  // canvas so the train lights and runner cannot register as camera motion.
  const windows = () => page.locator("#pigment").evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d")!;
    const x = canvas.width / 1040, y = canvas.height / 585;
    return [[510, 265, 130], [953, 265, 77], [668, 90, 54]].map(([left, top, width]) => {
      const pixels = ctx.getImageData(left * x, top * y, width * x, 75 * y).data;
      return Array.from(pixels.filter((_, i) => i % 124 === 0));
    });
  });
  const before = await windows();
  await step(page, 240);
  const after = await windows();
  const [left, right, tower] = after.map((row, i) => {
    const diff = row.reduce((sum, v, j) => sum + Math.abs(v - before[i][j]), 0);
    return diff / row.length;
  });
  expect(left).toBeGreaterThan(8);
  expect(right).toBeGreaterThan(8);
  expect(tower).toBeGreaterThan(2);
});
