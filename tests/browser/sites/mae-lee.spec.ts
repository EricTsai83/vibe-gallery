import { expect, test } from "@playwright/test";
import { open } from "../open-site";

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

test("Mae Lee folds track notes back up and clears the touch highlight", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const site = await open(page, "mae-lee");
  const track = site.locator("#Album details").first();
  const title = track.locator("summary");
  const toggle = () => (isMobile ? title.tap() : title.click());
  const color = await title.evaluate((el) => getComputedStyle(el).color);
  const closed = await track.evaluate((el) => el.offsetHeight);
  await toggle();
  await expect(track.locator("p")).toBeVisible();
  const expanded = await track.evaluate(async (el) => {
    await Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished));
    return el.offsetHeight;
  });
  expect(expanded).toBeGreaterThan(closed);

  // WebKit can animate the grid while the actual row snaps shut.
  await toggle();
  const heights = await track.evaluate(async (el, closed) => {
    const samples = [];
    while (el.offsetHeight > closed) {
      samples.push(el.offsetHeight);
      await new Promise(requestAnimationFrame);
    }
    return samples;
  }, closed);
  expect(heights.some((height) => height < expanded)).toBe(true);
  await expect(track.locator("p")).toBeHidden();
  if (isMobile) {
    await expect(title).toHaveCSS("color", color);
    await expect(title).toHaveCSS("padding-left", "0px");
  }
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
