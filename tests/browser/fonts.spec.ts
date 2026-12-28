import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test, type Locator } from "@playwright/test";

// Check that the face actually loads, including inside independent documents.
async function expectFace(text: Locator, family: string, style = "normal") {
  const faces = await text.evaluate(async (element) => {
    const css = getComputedStyle(element);
    // FontFaceSet.load also tries local() fallbacks in the supplied list.
    // The site's primary face must load even without Arial or Times New Roman.
    const primary = css.fontFamily.split(",")[0];
    const font = `${css.fontStyle} ${css.fontWeight} 16px ${primary}`;
    return (await document.fonts.load(font, "Aa")).map((face) => ({
      family: face.family.replace(/["']/g, ""),
      style: face.style,
    }));
  });
  expect(faces).toContainEqual({ family, style });
}

test("gallery and works serve their fonts without Google requests", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(request.url())) {
      requests.push(request.url());
    }
  });
  await page.goto("/");
  await expectFace(page.locator(".site-title").first(), "Newsreader");
  await expectFace(page.locator(".ink-filter").first(), "DM Sans");

  await page.goto("/sites/between-worlds/");
  await expectFace(
    page.locator(".night-copy h1 span").last(),
    "Newsreader",
    "italic",
  );

  await page.goto("/sites/phase-shift/");
  await expectFace(page.frameLocator("iframe").locator("h1"), "DM Sans");

  await page.goto("/sites/forma/");
  await expectFace(page.frameLocator("iframe").locator("h1"), "DM Sans");
  expect(requests).toEqual([]);
});

test("Between Worlds embeds both families and real italics in its offline file", async ({
  page,
}) => {
  test.skip(!!process.env.GALLERY_URL, "The offline file is built locally.");
  await page.route(/^https?:/, (route) => route.abort());
  await page.goto(pathToFileURL(resolve("apps/gallery/dist/index.html")).href);
  await expect(page).toHaveTitle("Between Worlds · Vibe Gallery");
  await expect(
    page.getByRole("heading", { name: "Between Worlds" }),
  ).toBeVisible();
  await expect(page.getByRole("link")).toHaveCount(0);
  await expect(page.locator("#pigment")).toBeVisible();
  const images = page.locator(".painting img");
  await expect(images).toHaveCount(8);
  expect(
    await images.evaluateAll((images: HTMLImageElement[]) =>
      images.every(
        (image) =>
          image.src.startsWith("data:image/webp;") && image.naturalWidth > 0,
      ),
    ),
  ).toBe(true);
  await page.keyboard.press("3");
  await expect(page.locator("#moon")).toHaveAttribute("data-world", "fantasy");
  const titles = page.locator(".night-copy h1 span");
  await expectFace(titles.nth(0), "Newsreader");
  await expectFace(titles.nth(1), "DM Sans");
  await expectFace(titles.nth(2), "Newsreader", "italic");
});
