import { expect, test } from "@playwright/test";

test("Forma can change direction mid-transition and settle with reduced motion", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/works/forma/index.html");
  const canvas = page.getByRole("img", { name: /chrome sculpture/ });
  const next = page.getByRole("button", { name: "Next object" });
  await next.click();
  await expect(canvas).toHaveAccessibleName(/Orbit/);
  const scale = () =>
    canvas.evaluate(
      (node) => node.getBoundingClientRect().width / node.clientWidth,
    );
  await expect.poll(scale).toBeLessThan(0.97);
  if (isMobile) {
    await page.getByRole("button", { name: "Objects" }).click();
    await page.getByRole("button", { name: /Loop/ }).click();
  } else {
    await page.getByRole("button", { name: "Previous object" }).click();
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(canvas).toHaveAccessibleName(/Loop/);
  await expect.poll(scale).toBeCloseTo(1);
  await expect(page.getByLabel("Iris")).toBeInViewport({ ratio: 1 });
  await canvas.press("ArrowLeft");
  const initial = await canvas.screenshot();
  await canvas.press("ArrowRight");
  const rotated = await canvas.screenshot();
  expect(rotated.equals(initial)).toBe(false);
  expect((await canvas.screenshot()).equals(rotated)).toBe(true);
});

test("the Canvas 2D fallback pauses behind dialogs and resumes spinning", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype;
    canvas.getContext = new Proxy(canvas.getContext, {
      apply(target, element, args) {
        return args[0] === "webgl2"
          ? null
          : Reflect.apply(target, element, args);
      },
    });
  });
  await page.goto("/works/forma/index.html");
  const moving = () =>
    page.locator("canvas").evaluate(async (canvas: HTMLCanvasElement) => {
      const tick = () =>
        new Promise<number>((resolve) => requestAnimationFrame(resolve));
      await tick();
      const before = canvas.toDataURL();
      await tick();
      await tick();
      return canvas.toDataURL() !== before;
    });
  await page.getByRole("button", { name: "Spin" }).click();
  await expect.poll(moving).toBe(true);
  await page.getByRole("button", { name: "About" }).click();
  await expect.poll(moving).toBe(false);
  await page.getByRole("button", { name: "Close" }).click();
  await expect.poll(moving).toBe(true);
});
