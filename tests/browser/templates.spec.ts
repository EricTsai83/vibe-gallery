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
  await site
    .getByRole("navigation")
    .getByRole("link", { name: "Shop", exact: true })
    .click();
  await site.getByRole("button", { name: "Seating" }).click();
  await expect(site.getByRole("heading", { level: 3 })).toHaveCount(2);
  await site.getByRole("button", { name: /Moss lounge/ }).click();
  await site.getByText(/Add to bag/).click();
  await site.getByLabel(/Add one Moss/).click();
  await expect(site.getByRole("dialog")).toContainText("$2560");
  await page.reload();
  await site.getByLabel("Shopping bag, 2").click();
  await site.getByLabel(/Remove one/).click();
  await site.getByText("Checkout").click();
  await site.getByText("Confirm demo order").click();
  await expect(site.getByRole("dialog")).toContainText("No order was placed");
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
