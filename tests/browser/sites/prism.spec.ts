import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

test("move the reflection, inspect a single print and save its finish", async ({
  page,
  isMobile,
}) => {
  await page.goto("/sites/prism/");
  const work = page.frameLocator('iframe[title="badass"]');
  const button = (name: string) =>
    work.getByRole("button", { name, exact: true });
  const hisoka = work.locator("article.hisoka canvas");
  const heart = work.locator("article.hisoka-heart canvas");
  await expect(work.locator("article .face")).toHaveCount(4);
  for (const label of ["Hisoka SSR", "Hisoka UR", "Frieza SSR", "Frieza UR"]) {
    await expect(
      work.getByRole("img", { name: label, includeHidden: true }),
    ).toHaveCount(1);
  }
  await expect(hisoka).toHaveAttribute("data-engine", /^(vgpu|canvas)$/);
  await expect(heart).toBeVisible({ visible: !isMobile });
  const box = (await hisoka.boundingBox())!;
  const pixels = () =>
    page.screenshot({
      clip: {
        x: box.x + box.width / 2 - 60,
        y: box.y + box.height / 2 - 60,
        width: 120,
        height: 120,
      },
    });
  const original = await pixels();
  if (isMobile) {
    await page.mouse.move(box.x + 10, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.up();
    await expect(hisoka).toBeVisible();
  } else await hisoka.hover();
  await expect.poll(async () => (await pixels()).equals(original)).toBe(false);
  const foil = work.getByRole("switch", { name: "Foil" });
  await expect(foil).toBeChecked();
  await foil.click();
  await expect(foil).not.toBeChecked();
  const matte = await pixels();
  await button("Shatter").click();
  await expect.poll(async () => (await pixels()).equals(matte)).toBe(false);
  if (!isMobile) await button("Inspect Hisoka SSR").click();
  await expect(heart).toBeHidden();
  await button("Next card").click();
  await expect(hisoka).toBeHidden();
  await expect(heart).toBeVisible();
  const download = page.waitForEvent("download");
  await button("Save Hisoka UR PNG").click();
  expect((await download).suggestedFilename()).toBe("badass-hisoka-ur.png");
  if (!isMobile) {
    await button("Back to collection").click();
    await expect(button("Inspect Hisoka UR")).toBeVisible();
  }
});

test("a card link opens just the requested print", async ({ page }) => {
  await page.goto("/works/prism/index.html?card=hisoka-heart");
  await expect(page).toHaveTitle("badass — Holo Archive");
  await expect(
    page.getByRole("heading", { name: "Badass", exact: true }),
  ).toBeVisible();
  await expect(page.locator("article.hisoka-heart canvas")).toBeVisible();
  await expect(page.locator("article.hisoka")).toBeHidden();
  await page.getByRole("button", { name: "Previous card" }).click();
  await expect(page).toHaveURL(/card=hisoka$/);
  await page.reload();
  await expect(page.locator("article.hisoka canvas")).toBeVisible();
  await expect(page.locator("article.hisoka-heart")).toBeHidden();
});

test("browse the second pair and open each Frieza print", async ({
  page,
  isMobile,
}) => {
  await page.goto("/works/prism/index.html");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("HISOKA")).toHaveAttribute("aria-pressed", "true");
  await button("FRIEZA").click();
  await expect(page).toHaveURL(/scene=frieza$/);
  await page.reload();
  await expect(button("FRIEZA")).toHaveAttribute("aria-pressed", "true");
  await expect(button("HISOKA")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("article.hisoka")).toBeHidden();
  await expect(page.locator("article.frieza-ruin canvas")).toBeVisible();
  await expect(page.locator("article.frieza-gold canvas")).toBeVisible({
    visible: !isMobile,
  });
  const face = page.locator("article.frieza-ruin canvas");
  const touchCard = () => (isMobile ? face.tap() : face.click());
  await touchCard();
  await expect(page).toHaveURL(/scene=frieza$/);
  if (!isMobile) {
    await button("Inspect Frieza SSR").click();
    await touchCard();
    await expect(page).toHaveURL(/card=frieza-ruin$/);
  }
  await expect(face).toBeVisible();
  await button("Next card").click();
  await expect(page).toHaveURL(/card=frieza-gold$/);
  await page.reload();
  await expect(button("Save Frieza UR PNG")).toBeEnabled();
  await expect(page.locator("article:visible")).toHaveCount(1);
  await button("HISOKA").click();
  await expect(page).toHaveURL(/card=hisoka$/);
});

test("arrows switch editions without thumbnails and Save follows the visible card", async ({
  page,
  isMobile,
}) => {
  for (const [name, id, next] of [
    ["Hisoka", "hisoka", "hisoka-heart"],
    ["Frieza", "frieza-ruin", "frieza-gold"],
  ]) {
    await page.goto("/works/prism/index.html?card=" + id);
    await expect(page.locator(".deck img, .prints")).toHaveCount(0);
    if (isMobile) {
      await expect(page.locator(".under")).toHaveCount(0);
    } else {
      await expect(page.locator("article:visible .under button")).toHaveText([
        "Back",
        "Save",
      ]);
    }
    const save = page
      .locator(isMobile ? "header" : "article:visible")
      .getByRole("button", { name: /^Save / });
    await expect(save).toHaveAccessibleName("Save " + name + " SSR PNG");
    await page.getByRole("button", { name: "Next card" }).click();
    await expect(page.locator("article." + next + " canvas")).toBeVisible();
    await expect(save).toHaveAccessibleName("Save " + name + " UR PNG");
    await page.getByRole("button", { name: "Previous card" }).click();
    await expect(page.locator("article." + id + " canvas")).toBeVisible();
    await expect(page).toHaveURL(new RegExp("card=" + id + "$"));
  }
});

async function localImage(page: Page, width = 500, height = 700) {
  const url = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#2266ee";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#ff3366";
      ctx.fillRect(0, 0, w / 2, h);
      return canvas.toDataURL();
    },
    [width, height],
  );
  return {
    name: "art.png",
    mimeType: "image/png",
    buffer: Buffer.from(url.split(",")[1], "base64"),
  };
}

test("embedded Studio keeps the card and export reachable when changing orientation", async ({
  page,
  isMobile,
}) => {
  await page.goto("/sites/prism/");
  const work = page.frameLocator('iframe[title="badass"]');
  await work.getByRole("link", { name: "Studio" }).click();
  const save = work.getByRole("button", { name: "Export PNG" });
  await expect(save).toBeEnabled();
  const sizes = isMobile
    ? [
        [320, 568],
        [375, 706],
        [667, 375],
        [390, 844],
      ]
    : [
        [1280, 720],
        [844, 390],
        [1440, 900],
      ];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect(save).toBeInViewport({ ratio: 1 });
    await expect(work.locator(".proof canvas")).toBeInViewport({ ratio: 0.99 });
    await expect(work.getByRole("link", { name: "Demo" })).toBeInViewport({
      ratio: 1,
    });
    await expect
      .poll(() =>
        work
          .locator("body")
          .evaluate((body) => body.scrollWidth - body.clientWidth),
      )
      .toBe(0);
  }
  await work.getByLabel("Upload image").setInputFiles(await localImage(page));
  await expect(work.getByText("art.png")).toBeVisible();
  const download = page.waitForEvent("download");
  await save.click();
  expect((await download).suggestedFilename()).toBe("badass-card.png");
});

test("Studio exports one local image with no required labels or second upload", async ({
  page,
}) => {
  await page.goto("/works/prism/index.html?studio");
  const upload = page.getByLabel("Upload image");
  const save = page.getByRole("button", { name: /Export PNG/ });
  const canvas = page.locator(".proof canvas");
  await expect(save).toBeEnabled();
  await expect(page.locator("body")).not.toContainText(/SSR|\bUR\b/);
  await upload.setInputFiles(await localImage(page));
  await expect(page.getByText("art.png")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Full bleed" }),
  ).toHaveAttribute("aria-pressed", "true");
  const read = () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const ctx = el.getContext("2d")!;
      return [140, 890].map((x) => [...ctx.getImageData(x, 1300, 1, 1).data]);
    });
  expect(await read()).toEqual([
    [255, 51, 102, 255],
    [34, 102, 238, 255],
  ]);
  const downloaded = page.waitForEvent("download");
  await save.click();
  const png = await readFile(await (await downloaded).path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1060, 1484]);
  await upload.setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await read()).toEqual([
    [255, 51, 102, 255],
    [34, 102, 238, 255],
  ]);
  await expect(save).toBeEnabled();
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await expect(page.getByLabel("Text layer")).toBeDisabled();
});

test("Studio drops only sample labels when replacing the example", async ({
  page,
}) => {
  await page.goto("/works/prism/index.html?studio");
  const text = page.getByRole("button", { name: "Text", exact: true });
  await text.click();
  const input = page.getByLabel("Text content");
  const title = await input.inputValue();
  await page.getByRole("button", { name: "Add text" }).click();
  await input.fill(title);
  await page
    .getByLabel("Upload image")
    .setInputFiles("sites/prism/src/reika.webp");
  await expect(page.getByText("reika.webp")).toBeVisible();
  await text.click();
  await expect(page.getByLabel("Text layer").locator("option")).toHaveCount(1);
  await expect(input).toHaveValue(title);
  await input.fill("Atlas");
  await page.getByLabel("Upload image").setInputFiles(await localImage(page));
  await expect(page.getByText("art.png")).toBeVisible();
  await text.click();
  await expect(input).toHaveValue("Atlas");
});

test("Studio fits wide photos and positions editable text on the print", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/works/prism/index.html?studio");
  await page
    .getByLabel("Upload image")
    .setInputFiles(await localImage(page, 900, 500));
  await expect(page.getByText("art.png")).toBeVisible();
  const canvas = page.locator(".proof canvas");
  const snapshot = () =>
    canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const full = await snapshot();
  await button("Fit").click();
  expect((await snapshot()) === full).toBe(false);
  await page.getByLabel("Zoom").fill("180");
  const zoomed = await snapshot();
  await canvas.press("ArrowRight");
  expect((await snapshot()) === zoomed).toBe(false);
  await button("Caption").click();
  await button("Text").click();
  const clean = await snapshot();
  await button("Add text").click();
  await page.getByLabel("Text content").fill("夜行者");
  await page.getByLabel("Text size").fill("95");
  const before = await snapshot();
  expect(before === clean).toBe(false);
  const box = (await page.locator(".selection").boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y - 40, { steps: 4 });
  await page.mouse.up();
  await expect
    .poll(async () => (await page.locator(".selection").boundingBox())!.y)
    .toBeLessThan(box.y - 30);
  const moved = await snapshot();
  expect(before === moved).toBe(false);
  await button("Add text").click();
  await page.getByLabel("Text content").fill("Second");
  await button("Delete text").click();
  expect((await snapshot()) === moved).toBe(true);
  await button("Delete text").click();
  expect((await snapshot()) === clean).toBe(true);
  await button("Reset").click();
  expect((await snapshot()) === full).toBe(true);
});

test("a single upload has live Demo finishes, two metals and exportable reflections", async ({
  page,
  isMobile,
}) => {
  // Exercise the CPU path deterministically and compare actual downloaded pixels.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  await page.goto("/works/prism/index.html?studio");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const canvas = page.locator(".proof canvas");
  const sample = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.getByLabel("Upload image").setInputFiles(await localImage(page));
  await expect(page.getByText("art.png")).toBeVisible();
  await button("Framed").click();
  const silver = await sample();
  await button("Gold").click();
  expect((await sample()) === silver).toBe(false);
  await button("Silver").click();
  await button("Prism").click();
  const first = await sample();
  expect(first === silver).toBe(false);
  const position = { x: 22, y: 35 };
  if (isMobile) await canvas.tap({ position });
  else await canvas.hover({ position });
  await expect.poll(async () => (await sample()) === first).toBe(false);
  const lit = await sample();
  const download = page.waitForEvent("download");
  await button("Export PNG").click();
  const png = await readFile(await (await download).path());
  expect(png.equals(Buffer.from(lit.split(",")[1], "base64"))).toBe(true);
  await button("Shatter").click();
  expect((await sample()) === lit).toBe(false);
  await button("Etch").click();
  const etched = await sample();
  expect(etched === lit).toBe(false);
  await page.getByRole("switch", { name: "Foil" }).click();
  expect((await sample()) === silver).toBe(true);
  await button("Preview").click();
  await button("Reveal").click();
  await expect(button("Reveal").locator("svg")).toHaveCount(0);
  const revealBox = await button("Reveal").boundingBox();
  const front = page.locator(".custom-front canvas");
  await expect(front).toBeInViewport({ ratio: 0.99 });
  if (!isMobile) {
    await button("Compare cards").click();
    await expect(page.locator("article:visible")).toHaveCount(2);
    await button("Inspect Front").click();
  }
  const metal = () =>
    page.locator("article:visible canvas").evaluate((c: HTMLCanvasElement) => {
      const [r, , b] = c.getContext("2d")!.getImageData(250, 8, 1, 1).data;
      return r - b;
    });
  expect(await metal()).toBeLessThan(0);
  await button("Reveal").click();
  await expect(page.locator(".custom-back canvas")).toBeInViewport({
    ratio: 0.99,
  });
  expect(await metal()).toBeGreaterThan(0);
  expect(await button("Reveal").boundingBox()).toEqual(revealBox);
  await button("Prism").click();
  const save = page.waitForEvent("download");
  await button("Save Back PNG").click();
  expect((await save).suggestedFilename()).toBe("badass-custom-back.png");
});

test("Studio keeps a draft and optional custom back across preview and Demo", async ({
  page,
}) => {
  await page.goto("/works/prism/index.html");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const studio = page.getByRole("link", { name: "Studio" });
  await studio.click();
  await page.getByLabel("Upload image").setInputFiles(await localImage(page));
  await expect(page.getByText("art.png")).toBeVisible();
  await button("Preview").click();
  await page
    .getByLabel("Upload card back")
    .setInputFiles({ ...(await localImage(page, 800, 600)), name: "back.png" });
  await expect(page.getByText("back.png")).toBeVisible();
  await button("Back").click();
  await button("Text").click();
  await button("Add text").click();
  await page.getByLabel("Text content").fill("Card back");
  await button("Front").click();
  await button("Text").click();
  await expect(page.getByLabel("Text layer")).toBeDisabled();
  await button("Preview").click();
  await button("Neon").click();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await button("Reveal").click();
  await expect(
    page.getByRole("group", { name: "Reveal controls" }),
  ).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  await expect(page.locator(".edition-reveal canvas")).toBeVisible();
  await expect(button("Save Front PNG")).toBeEnabled();
  await button("Reveal").click();
  await expect(button("Save Back PNG")).toBeEnabled();
  await button("Next card").click();
  await expect(button("Save Front PNG")).toBeEnabled();
  await page.keyboard.press("ArrowLeft");
  await expect(button("Save Back PNG")).toBeEnabled();
  await studio.click();
  await page.getByRole("link", { name: "Demo" }).click();
  await button("FRIEZA").click();
  await studio.click();
  await expect(page.getByText("art.png")).toBeVisible();
  await button("Preview").click();
  await expect(page.getByText("back.png")).toBeVisible();
  await expect(button("Neon")).toHaveAttribute("aria-pressed", "true");
  await button("Remove card back").click();
  await expect(page.getByText("back.png")).toHaveCount(0);
  await page.getByRole("link", { name: "Demo" }).click();
  await expect(page.locator("article.frieza-ruin canvas")).toBeVisible();
});

test("character controls switch the embedded collection by name and keyboard", async ({
  page,
  isMobile,
}) => {
  await page.goto("/sites/prism/");
  const work = page.frameLocator('iframe[title="badass"]');
  const scenes = work.getByRole("group", { name: "Character" });
  const hisoka = scenes.getByRole("button", { name: "HISOKA" });
  const frieza = scenes.getByRole("button", { name: "FRIEZA" });
  await expect(scenes.getByRole("button")).toHaveCount(2);
  if (isMobile) await frieza.tap();
  else await frieza.click();
  await expect(work.locator("article.frieza-ruin canvas")).toBeVisible();
  if (isMobile) {
    await work.getByRole("button", { name: "Next card" }).tap();
    await expect(work.locator("article.frieza-gold canvas")).toBeVisible();
  }
  await frieza.press("ArrowLeft");
  await expect(hisoka).toBeFocused();
  await expect(hisoka).toHaveAttribute("aria-pressed", "true");
  await expect(work.locator("article.hisoka canvas")).toBeVisible();
});

test("side arrows and keys cycle only the selected character's cards", async ({
  page,
  isMobile,
}) => {
  await page.goto("/works/prism/index.html?scene=frieza");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  if (!isMobile) await button("Inspect Frieza SSR").click();
  const next = button("Next card");
  const previous = button("Previous card");
  for (const name of ["Frieza", "Hisoka"]) {
    await button(name.toUpperCase()).click();
    if (isMobile) await next.tap();
    else await next.click();
    await expect(button("Save " + name + " UR PNG")).toBeVisible();
    await next.press("ArrowRight");
    await expect(button("Save " + name + " SSR PNG")).toBeVisible();
    await previous.click();
    await expect(button("Save " + name + " UR PNG")).toBeVisible();
    await previous.press("ArrowLeft");
    await expect(button("Save " + name + " SSR PNG")).toBeVisible();
  }
});

test("single card, adjacent controls and finishes fit the viewport", async ({
  page,
  isMobile,
}) => {
  await page.goto("/works/prism/index.html?card=frieza-ruin");
  const card = page.locator("article.frieza-ruin canvas");
  await expect(card).toBeVisible();
  const sizes = isMobile
    ? [
        [375, 706],
        [375, 812],
        [390, 844],
        [320, 568],
        [667, 375],
      ]
    : [
        [1440, 900],
        [1920, 1080],
        [1280, 720],
        [844, 390],
      ];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const root = document.documentElement;
          return [
            root.scrollWidth - innerWidth,
            root.scrollHeight - innerHeight,
          ];
        }),
      )
      .toEqual([0, 0]);
    const face = (await card.boundingBox())!;
    const controls = (await page.locator(".modes").boundingBox())!;
    expect(controls.y).toBeGreaterThanOrEqual(face.y + face.height);
    await expect(page.getByRole("button", { name: "Reveal" })).toBeInViewport({
      ratio: 1,
    });
    if (isMobile) {
      const save = page.getByRole("button", { name: "Save Frieza SSR PNG" });
      await expect(save).toBeInViewport({ ratio: 1 });
      const box = (await save.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(face.y);
      if (width === 375 && height === 812)
        expect(controls.y + controls.height).toBeLessThanOrEqual(706);
    }
    for (const side of ["Previous", "Next"]) {
      const arrow = page.getByRole("button", { name: side + " card" });
      await expect(arrow).toBeInViewport({ ratio: 1 });
      const box = (await arrow.boundingBox())!;
      expect(box.y + box.height / 2).toBeCloseTo(face.y + face.height / 2, 0);
      const center = box.x + box.width / 2;
      if (side === "Previous") expect(center).toBeLessThanOrEqual(face.x + 1);
      else expect(center).toBeGreaterThanOrEqual(face.x + face.width - 1);
    }
    await expect(page.locator(".modes")).toBeInViewport({ ratio: 1 });
  }
});

test("a single print loads only its artwork and recovers from slow edition changes", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  const requested: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/^\/works\/prism\/[^/]+\.webp$/.test(path)) requested.push(path);
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/works/prism/index.html?card=frieza-gold");
  const gold = page.locator("article.frieza-gold canvas");
  await expect(gold).toHaveAttribute("data-engine", "canvas");
  expect(requested).toEqual(["/works/prism/frieza-gold.webp"]);

  let release!: () => void;
  const loading = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/prism/frieza-ruin.webp", async (route) => {
    await loading;
    await route.continue();
  });
  const request = page.waitForRequest("**/prism/frieza-ruin.webp");
  await button("Previous card").click();
  await request;
  try {
    await expect(button("Save Frieza SSR PNG")).toBeDisabled();
    await button("Next card").click();
    await expect(gold).toBeVisible();
    await page.getByRole("switch", { name: "Foil" }).click();
  } finally {
    release();
  }
  await button("Previous card").click();
  await expect(button("Save Frieza SSR PNG")).toBeEnabled();
  await expect(page.locator("article canvas")).toHaveCount(1);
  await expect(page.getByRole("switch", { name: "Foil" })).not.toBeChecked();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("legacy Lab links open Studio without loading collection prints", async ({
  page,
}) => {
  const artwork: string[] = [];
  page.on("request", (request) => {
    if (/\/prism\/(thumbs\/)?(hisoka|frieza).*\.webp$/.test(request.url()))
      artwork.push(request.url());
  });
  await page.goto("/works/prism/index.html?lab");
  await expect(page).toHaveURL(/studio/);
  await expect(page.getByRole("region", { name: "Card editor" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Character" })).toHaveCount(0);
  await expect(page.locator(".proof canvas")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(artwork).toEqual([]);
});

test("Demo keeps the selected card and foil finish across reveal and Studio", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/works/prism/index.html?card=frieza-gold");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const foil = page.getByRole("switch", { name: "Foil" });
  await button("Shatter").click();
  await foil.click();
  await expect(foil).not.toBeChecked();
  await expect(button("Shatter")).toHaveAttribute("aria-pressed", "false");
  await foil.click();
  await expect(button("Shatter")).toHaveAttribute("aria-pressed", "true");
  await button("Reveal").click();
  await expect(page.locator(".edition-reveal")).toHaveCount(0);
  await expect(page.locator("article.frieza-ruin canvas")).toBeVisible();
  await button("Reveal").click();
  await expect(page.locator("article.frieza-gold canvas")).toBeVisible();
  await expect(button("Shatter")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Studio" }).click();
  await expect(page).toHaveURL(/\?studio=?$/);
  await expect(page.getByRole("group", { name: "Character" })).toHaveCount(0);
  await button("Preview").click();
  await button("Reveal").click();
  const slider = page.getByRole("slider");
  await expect(slider).toBeEnabled();
  await expect(slider).toHaveValue("1000");
  await expect(button("Solar")).toHaveAttribute("aria-pressed", "true");
  await slider.fill("670");
  const transition = page.getByRole("switch", { name: "Transition" });
  await transition.click();
  await expect(transition).not.toBeChecked();
  await expect(slider).toHaveValue("1000");
  await button("Reveal").click();
  await expect(slider).toHaveValue("0");
  await button("Neon").click();
  await expect(transition).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(button("Neon")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Demo" }).click();
  await expect(page).toHaveURL(/card=frieza-gold$/);
  await expect(page.locator("article.frieza-gold canvas")).toBeVisible();
  await expect(button("Shatter")).toHaveAttribute("aria-pressed", "true");
});

test("Reveal keeps its label and character in both directions", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  for (const [scene, ssr, ur] of [
    ["hisoka", "hisoka", "hisoka-heart"],
    ["frieza", "frieza-ruin", "frieza-gold"],
  ]) {
    await page.goto("/works/prism/index.html?scene=" + scene);
    await button("Shatter").click();
    const reveal = button("Reveal");
    const box = await reveal.boundingBox();
    await expect(reveal.locator("svg")).toHaveCount(0);
    for (const target of [ur, ssr]) {
      await reveal.click();
      const overlay = page.locator(".edition-reveal canvas");
      await expect(overlay).toHaveAttribute("data-engine", /^(vgpu|canvas)$/);
      await expect(reveal).toBeDisabled();
      await expect(reveal).toHaveText("Reveal");
      const source = page.locator("article:visible canvas");
      expect(await overlay.boundingBox()).toEqual(await source.boundingBox());
      await expect(page.locator(".playback")).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp("card=" + target + "$"));
      await expect(overlay).toHaveCount(0);
      await expect(reveal).toBeEnabled();
      expect(await reveal.boundingBox()).toEqual(box);
      await expect(page.locator("article." + target + " canvas")).toBeVisible();
      await expect(button(scene.toUpperCase())).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(button("Shatter")).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("article:visible")).toHaveCount(1);
    }
  }
});

test("switching characters cancels the active Demo reveal", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/works/prism/index.html?card=hisoka");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Reveal").click();
  await expect(page.locator(".edition-reveal canvas")).toBeVisible();
  await button("FRIEZA").click();
  await expect(page.locator(".edition-reveal")).toHaveCount(0);
  await expect(button("Save Frieza SSR PNG")).toBeEnabled();
  await button("Reveal").click();
  await expect(button("Save Frieza UR PNG")).toBeEnabled();
  await expect(page).toHaveURL(/card=frieza-gold$/);
});

test("a sample link plays once and can stop mid-reveal", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/works/prism/index.html?reveal");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Pause").click();
  const slider = page.getByRole("slider");
  const paused = await slider.inputValue();
  await expect(button("Reveal")).toBeVisible();
  await expect(slider).toHaveValue(paused);
  await button("Reveal").click();
  await expect(button("Reveal")).toBeVisible();
  await expect(slider).toHaveValue("1000");
  await page.keyboard.press("Escape");
  await expect(page.locator("article.hisoka canvas")).toBeVisible();
});

test("SSR stays gold and UR reflects a rainbow over silver ink", async ({
  page,
}) => {
  // Sample the printed rim directly without device scaling or screenshot compression.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  for (const [id, gold] of [
    ["hisoka", true],
    ["hisoka-heart", false],
    ["frieza-ruin", true],
    ["frieza-gold", false],
  ] as const) {
    await page.goto("/works/prism/index.html?card=" + id);
    const face = page.locator("article:visible canvas");
    await expect(face).toHaveAttribute("data-engine", "canvas");
    const sample = () =>
      face.evaluate((canvas: HTMLCanvasElement) => {
        const row = canvas
          .getContext("2d")!
          .getImageData(100, 8, canvas.width - 200, 1).data;
        const warmth = [];
        for (let i = 0; i < row.length; i += 4)
          warmth.push(row[i] - row[i + 2]);
        return {
          mean: warmth.reduce((a, b) => a + b, 0) / warmth.length,
          warmest: Math.max(...warmth),
          coolest: Math.min(...warmth),
        };
      });
    const initial = await sample();
    const box = (await face.boundingBox())!;
    await face.hover({
      position: { x: box.width * 0.2, y: box.height * 0.15 },
    });
    await expect.poll(sample).not.toEqual(initial);
    const lit = await sample();
    await page.getByRole("switch", { name: "Foil" }).click();
    const matte = await sample();
    if (gold) {
      for (const rim of [initial, lit, matte])
        expect(rim.mean, id).toBeGreaterThan(45);
    } else {
      expect(lit.warmest, id).toBeGreaterThan(40);
      expect(lit.coolest, id).toBeLessThan(-80);
      expect(matte.mean, id).toBeLessThan(-5);
      expect(matte.warmest, id).toBeLessThanOrEqual(1);
    }
  }
});

test("Prism starts clean and UR Etch only changes the surrounding artwork", async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  for (const [slug, x, y, faceX, faceY] of [
    ["hisoka-heart", 0.22, 0.52, 0.45, 0.26],
    ["frieza-gold", 0.84, 0.44, 0.33, 0.32],
  ] as const) {
    await page.goto("/works/prism/index.html?card=" + slug);
    const card = page.locator("article:visible canvas");
    await expect(card).toBeVisible();
    await expect(button("Prism")).toHaveAttribute("aria-pressed", "true");
    await expect(button("Reveal")).toBeInViewport({ ratio: 1 });
    const box = (await card.boundingBox())!;
    await card.hover({ position: { x: x * box.width, y: y * box.height } });
    const face = () =>
      page.screenshot({
        clip: {
          x: box.x + faceX * box.width - 20,
          y: box.y + faceY * box.height - 20,
          width: 40,
          height: 40,
        },
      });
    const plain = await card.screenshot();
    const portrait = await face();
    await button("Etch").click();
    await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
    expect((await card.screenshot()).equals(plain)).toBe(false);
    expect((await face()).equals(portrait)).toBe(true);
    await button("Prism").click();
    expect((await card.screenshot()).equals(plain)).toBe(true);
    await button("Previous card").click();
    await expect(button("Etch")).toHaveCount(0);
  }
});
