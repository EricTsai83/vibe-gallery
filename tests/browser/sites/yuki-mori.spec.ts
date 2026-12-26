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
