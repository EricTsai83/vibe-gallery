import { expect, test } from "@playwright/test";
import { open } from "../open-site";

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
  // Phones may receive the 828 px copy of the tall painting.
  const painting = (name: string) =>
    isMobile
      ? new RegExp(`^${name}-tall(-828)?\\.webp$`)
      : new RegExp(`^${name}\\.webp$`);
  expect(await source(".scene picture:first-child img")).toMatch(
    painting("studio"),
  );
  const card = site.locator(".collection img").first();
  await expect(card).toBeAttached();
  await expect(card).not.toHaveAttribute("src");
  await expect(night).toHaveCount(0);
  await light.focus();
  expect(await source(".evening img")).toMatch(painting("studio-night"));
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
  await expect(card).toHaveAttribute("src", /\.webp$/);
  await card.evaluate((image: HTMLImageElement) => image.decode());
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
