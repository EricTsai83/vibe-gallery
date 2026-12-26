import { expect, type Page } from "@playwright/test";

export async function open(page: Page, slug: string) {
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
