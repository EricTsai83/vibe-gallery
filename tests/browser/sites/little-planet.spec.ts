import { test, expect, type Locator, type Page } from "@playwright/test";
import { trails } from "../../../sites/little-planet/src/trails";
import { open } from "../open-site";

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
