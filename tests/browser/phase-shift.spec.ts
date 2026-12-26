import { expect, test } from "@playwright/test";

test("waves keep moving during input and recover after the canvas is hidden", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/works/phase-shift/index.html");
  const canvas = page.locator("canvas");
  const rate = page.getByRole("slider", { name: "rate" });
  await expect(rate).toBeVisible();

  // Only rate changes during the drag, so pixels change only if time advances.
  const moves = (drag = false) =>
    canvas.evaluate(async (element: HTMLCanvasElement, dragging) => {
      const input = document.querySelector<HTMLInputElement>(
        '[aria-label="rate"]',
      )!;
      const frame = () => new Promise(requestAnimationFrame);
      await frame();
      await frame();
      const before = element.toDataURL();
      for (let i = 0; i < 12; i++) {
        if (dragging) {
          input.value = String(60 + i);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
        await frame();
      }
      return before !== element.toDataURL();
    }, drag);

  expect(await moves(true)).toBe(true);
  await canvas.evaluate((element) => (element.style.display = "none"));
  await expect
    .poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.width))
    .toBe(0);
  await canvas.evaluate((element) => element.style.removeProperty("display"));
  await expect(canvas).toBeVisible();
  expect(await moves()).toBe(true);
  await rate.fill("0");
  expect(await moves()).toBe(false);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await rate.fill("100");
  expect(await moves()).toBe(false);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await moves()).toBe(true);
  expect(errors).toEqual([]);
});

test("Phase Shift explains when Canvas 2D is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/works/phase-shift/index.html");
  await expect(
    page.getByText("Canvas 2D is unavailable in this browser."),
  ).toBeVisible();
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(page.getByRole("button")).toHaveCount(0);
});
