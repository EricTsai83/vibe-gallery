import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

test("move the reflection, inspect a single print and save its finish", async ({
  page,
  isMobile,
}) => {
  await page.goto("/sites/badass/");
  const work = page.frameLocator('iframe[title="Badass"]');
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
  await expect(button("Prism")).toHaveAttribute("aria-pressed", "true");
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await button("Etch").click();
  await button("Prism").click();
  await expect(work.locator(".finish[aria-pressed=true]")).toHaveCount(0);
  await expect(button("Prism")).toHaveAttribute("aria-pressed", "false");
  const matte = await pixels();
  await button("Shatter").click();
  expect((await pixels()).equals(matte)).toBe(true);
  await hisoka.hover();
  await expect.poll(async () => (await pixels()).equals(matte)).toBe(false);
  await page.mouse.move(0, 0);
  await expect.poll(async () => (await pixels()).equals(matte)).toBe(true);
  if (!isMobile) await button("Inspect Hisoka SSR").click();
  await expect(heart).toBeHidden();
  await button("Next card").click();
  await expect(hisoka).toBeHidden();
  await expect(heart).toBeVisible();
  const download = page.waitForEvent("download");
  await button("Save Hisoka UR PNG").click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe("badass-hisoka-ur.png");
  const png = await readFile(await saved.path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1060, 1484]);
  if (!isMobile) {
    await button("Back to collection").click();
    await expect(button("Inspect Hisoka UR")).toBeVisible();
  }
});

test("Shatter and Prism sweep in and fade back to the print without a flash", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date(0) });
  await page.clock.pauseAt(new Date(1000));
  await page.goto("/works/prism/index.html?card=frieza-gold");
  const card = page.locator(".face canvas");
  await expect(card).toBeVisible();

  await page.getByRole("button", { name: "Etch", exact: true }).dispatchEvent("click");
  await page.clock.fastForward(1600);

  // Measure how much the preview differs from the unlit card, independent
  // of the palette, rendering engine and display resolution.
  const contrast = await card.evaluateHandle((canvas: HTMLCanvasElement) => {
    const sample = document.createElement("canvas");
    sample.width = 64;
    sample.height = 90;
    const ctx = sample.getContext("2d", { willReadFrequently: true })!;
    function read() {
      ctx.drawImage(canvas, 0, 0, sample.width, sample.height);
      return ctx.getImageData(0, 0, sample.width, sample.height).data;
    }
    const base = read();
    return () => {
      const pixels = read();
      return pixels.reduce((sum, v, i) => sum + Math.abs(v - base[i]), 0) / pixels.length;
    };
  });
  async function after(ms: number) {
    if (ms) await page.clock.fastForward(ms);
    return contrast.evaluate(read => read());
  }
  const select = (name: string) =>
    page.getByRole("button", { name, exact: true }).dispatchEvent("click");
  for (const name of ["Shatter", "Prism"]) {
    await select(name);
    expect(await after(0)).toBe(0);
    const peak = await after(600);
    const fading = await after(400);
    const tail = await after(170);
    expect(peak).toBeGreaterThan(1);
    expect(fading).toBeLessThan(peak);
    expect(tail).toBeGreaterThan(0);
    expect(tail).toBeLessThan(fading * 0.5);
    expect(await after(150)).toBe(0);
  }

  await select("Shatter");
  const interrupted = await after(550);
  await select("Shatter");
  expect(await after(0)).toBeCloseTo(interrupted);
  expect(await after(120)).toBeLessThan(interrupted);
  expect(await after(180)).toBe(0);
});

test("a card link opens just the requested print", async ({ page }) => {
  await page.goto("/works/prism/index.html?card=hisoka-heart");
  await expect(page).toHaveTitle("Badass — Holo Archive");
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
  await expect(page).toHaveURL(/card=hisoka-heart$/);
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
        "2×",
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
  await page.goto("/sites/badass/");
  const work = page.frameLocator('iframe[title="Badass"]');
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
    await expect(work.getByRole("link", { name: "Archive" })).toBeInViewport({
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
  await expect(page.locator(".finish[aria-pressed=true]")).toHaveCount(0);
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
  await button("Shatter").click();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await button("Etch").click();
  expect((await sample()) === silver).toBe(true);
  await button("Preview").click();
  await expect(page.locator(".finish[aria-pressed=true]")).toHaveCount(0);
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
      const scale = c.width / 1060;
      const [r, , b] = c
        .getContext("2d")!
        .getImageData(250 * scale, 8 * scale, 1, 1).data;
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
  await page.getByRole("link", { name: "Archive" }).click();
  await button("FRIEZA").click();
  await studio.click();
  await expect(page.getByText("art.png")).toBeVisible();
  await button("Preview").click();
  await expect(page.getByText("back.png")).toBeVisible();
  await expect(button("Neon")).toHaveAttribute("aria-pressed", "true");
  await button("Remove card back").click();
  await expect(page.getByText("back.png")).toHaveCount(0);
  await page.getByRole("link", { name: "Archive" }).click();
  await expect(page.locator("article.frieza-ruin canvas")).toBeVisible();
});

test("character controls switch the embedded collection by name and keyboard", async ({
  page,
  isMobile,
}) => {
  await page.goto("/sites/badass/");
  const work = page.frameLocator('iframe[title="Badass"]');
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
  const edition = isMobile ? "hisoka-heart" : "hisoka";
  await expect(work.locator(`article.${edition} canvas`)).toBeVisible();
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

test("the preloaded card already has a metallic rim while the artwork is pending", async ({
  page,
  isMobile,
}) => {
  const id = isMobile ? "hisoka-heart" : "hisoka";
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/prism/${id}.webp`, async (route) => {
    await pending;
    await route.continue();
  });
  const face = page.locator(`article.${id} .face`);
  try {
    await page.goto("/works/prism/index.html" + (isMobile ? `?card=${id}` : ""), {
      waitUntil: "domcontentloaded",
    });
    await expect(face).toHaveAttribute("aria-busy", "true");
    const preview = await page
      .locator('link[rel="preload"][as="image"]')
      .evaluate((link: HTMLLinkElement) => link.href);
    await expect(face).toHaveCSS("background-image", `url("${preview}")`);
    await expect(page.locator(".mural div")).toHaveCSS(
      "background-image",
      /\/thumbs\/hisoka\.webp/,
    );

    // The upper rim spans the print, even where the original artwork is dark.
    const brightness = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 420;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const row = ctx.getImageData(30, 2, 240, 1).data;
      let total = 0;
      for (let i = 0; i < row.length; i += 4)
        total += row[i] + row[i + 1] + row[i + 2];
      return total / (240 * 3);
    }, preview);
    expect(brightness).toBeGreaterThan(160);
  } finally {
    release();
  }
  await expect(face.locator("canvas")).toBeVisible();
  await expect(face).toHaveCSS("background-image", "none");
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
    await expect(page.getByText("Loading SSR…")).toBeVisible();
    await button("Next card").click();
    await expect(gold).toBeVisible();
    await button("Etch").click();
    await button("Prism").click();
  } finally {
    release();
  }
  await button("Previous card").click();
  await expect(button("Save Frieza SSR PNG")).toBeEnabled();
  await expect(page.locator("article canvas")).toHaveCount(1);
  await expect(page.getByText("Loading SSR…")).toHaveCount(0);
  await expect(page.locator(".finish[aria-pressed=true]")).toHaveCount(0);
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
  const selected = page
    .getByRole("group", { name: "Card finish" })
    .getByRole("button", { pressed: true });
  await button("Etch").click();
  await button("Shatter").click();
  await expect(selected).toHaveText(["Shatter"]);
  await button("Shatter").click();
  await expect(selected).toHaveCount(0);
  await button("Shatter").click();
  await expect(selected).toHaveText(["Shatter"]);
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
  await page.getByRole("link", { name: "Archive" }).click();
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

test.describe("high-density phones", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });

  async function openCard(page: Page) {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date(0) });
    await page.clock.pauseAt(new Date(1000));
    await page.goto("/works/prism/index.html?card=hisoka");
    await expect(page.locator(".face canvas")).toHaveJSProperty("width", 1060);
    await page.clock.runFor(64);
  }

  test("the blended preview is opaque before the first touch", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 666 });
    // Emulate WebKit consuming the GPU frame on its first copy, even on
    // test runners with only a 2D canvas available.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "gpu", { value: undefined });
      const proto = CanvasRenderingContext2D.prototype;
      const draw = proto.drawImage;
      proto.drawImage = function (image: CanvasImageSource, ...args: number[]) {
        Reflect.apply(draw, this, [image, ...args]);
        if (
          image instanceof HTMLCanvasElement &&
          !image.isConnected &&
          image.dataset.engine === "canvas"
        ) {
          image.getContext("2d")!.clearRect(0, 0, image.width, image.height);
        }
      };
    });
    await openCard(page);
    const face = page.locator(".face canvas");
    const alpha = () =>
      face.evaluate((c: HTMLCanvasElement) =>
        c.getContext("2d")!.getImageData(c.width / 2, c.height / 2, 1, 1).data[3],
      );
    expect(await alpha()).toBe(255);
    await face.dispatchEvent("pointerdown", {
      pointerType: "touch",
      clientX: 180,
      clientY: 300,
    });
    await page.clock.runFor(32);
    expect(await alpha()).toBe(255);
  });

  test("only sustained slow frames lower the foil resolution, then idle restores it", async ({
    page,
  }) => {
    await openCard(page);
    const face = page.locator(".face canvas");
    async function drag(intervals: number[]) {
      for (const ms of intervals) {
        await face.dispatchEvent("pointermove", { clientX: 170, clientY: 340 });
        // Deliver a single animation frame at the end of each interval.
        await page.clock.fastForward(ms);
      }
    }
    await drag([16, 16, 90, 16, 16, 16, 16]);
    await expect(face).toHaveJSProperty("width", 1060);
    for (let i = 0; i < 5; i++) {
      await drag([16]);
      await page.clock.runFor(96);
    }
    await expect(face).toHaveJSProperty("width", 1060);
    await drag([32, 32, 32, 32, 32, 32, 32]);
    await expect(face).toHaveJSProperty("width", 530);
    await drag(Array(16).fill(16));
    await expect(face).toHaveJSProperty("width", 530);
    await page.clock.runFor(250);
    await expect(face).toHaveJSProperty("width", 1060);
    await drag([16, 16, 16, 16, 16]);
    await expect(face).toHaveJSProperty("width", 1060);
  });

  test("3D and Reveal adapt independently and zoom always uses the original", async ({
    page,
  }) => {
    await openCard(page);
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("3D").dispatchEvent("click");
    const card = page.locator(".tilt-card");
    const face = card.locator(".face canvas");
    await expect(face).toHaveJSProperty("width", 1060);
    await card.dispatchEvent("pointermove", {
      isPrimary: true,
      clientX: 90,
      clientY: 300,
    });
    for (let i = 0; i < 5; i++) await page.clock.fastForward(64);
    await expect(face).toHaveJSProperty("width", 530);
    const download = page.waitForEvent("download");
    await button("Save Hisoka SSR PNG").dispatchEvent("click");
    const png = await readFile(await (await download).path());
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1060, 1484]);
    await button("Zoom Hisoka SSR").dispatchEvent("click");
    const detail = page.locator(".detail-area canvas");
    await expect(detail).toHaveJSProperty("width", 1060);
    await expect(detail).toHaveJSProperty("height", 1484);
    await button("Close detail").dispatchEvent("click");

    await button("Reveal").dispatchEvent("click");
    const overlay = page.locator(".edition-reveal canvas");
    await expect(overlay).toHaveJSProperty("width", 1060);
    for (let i = 0; i < 5; i++) await page.clock.fastForward(64);
    await expect(overlay).toHaveJSProperty("width", 530);
    await page.clock.fastForward(1500);
    await expect(overlay).toHaveCount(0);
    await expect(page.locator(".hisoka-heart .face canvas")).toHaveJSProperty(
      "width",
      1060,
    );
  });
});

test("small previews average fine lines while zoom retains the print", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  const stripes = await page.evaluate(() => {
    const image = document.createElement("canvas");
    image.width = 1060;
    image.height = 1484;
    const ctx = image.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, image.width, image.height);
    ctx.fillStyle = "black";
    for (let x = 0; x < image.width; x += 2) ctx.fillRect(x, 0, 1, image.height);
    return image.toDataURL().split(",")[1];
  });
  await page.route("**/prism/hisoka.webp", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(stripes, "base64"),
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/works/prism/index.html?card=hisoka");
  await page.getByRole("button", { name: "Etch", exact: true }).click();
  await page.getByRole("button", { name: "Prism", exact: true }).click();
  const sample = (selector: string) =>
    page.locator(selector).evaluate((c: HTMLCanvasElement) => {
      const row = c
        .getContext("2d")!
        .getImageData(c.width / 2, c.height / 2, 2, 1).data;
      return [row[0], row[4]];
    });
  const preview = await sample(".face canvas");
  for (const value of preview) expect(Math.abs(value - 128)).toBeLessThan(2);
  await page.getByRole("button", { name: "Zoom Hisoka SSR" }).click();
  expect(await sample(".detail-area canvas")).toEqual([0, 255]);
});

test("SSR stays gold and UR keeps a rainbow border and name at rest and under light", async ({
  page,
}) => {
  // Sample the printed rim and name directly without device scaling or screenshot compression.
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
        const scale = canvas.width / 1060;
        const ctx = canvas.getContext("2d")!;
        const row = ctx.getImageData(100 * scale, 8 * scale, 860 * scale, 1).data;
        const title = ctx.getImageData(90 * scale, 1220 * scale, 610 * scale, 152 * scale).data;
        let bright = 0, warm = 0, cool = 0;
        for (let i = 0; i < title.length; i += 4) {
          const r = title[i], g = title[i + 1], b = title[i + 2];
          if (r + g + b < 390) continue; // Skip dark gaps between letters.
          bright++;
          if (r - b > 50) warm++;
          if (b - r > 65) cool++;
        }
        const warmth = [];
        for (let i = 0; i < row.length; i += 4)
          warmth.push(row[i] - row[i + 2]);
        return {
          mean: warmth.reduce((a, b) => a + b, 0) / warmth.length,
          warmest: Math.max(...warmth),
          coolest: Math.min(...warmth),
          warmLetters: warm / bright,
          coolLetters: cool / bright,
        };
      });
    await page.getByRole("button", { name: "Etch", exact: true }).click();
    const initial = await sample();
    const box = (await face.boundingBox())!;
    await face.hover({
      position: { x: box.width * 0.2, y: box.height * 0.15 },
    });
    await expect.poll(sample).not.toEqual(initial);
    const lit = await sample();
    // Move the light from the upper border directly over the lettering.
    await face.hover({
      position: { x: box.width * 0.35, y: box.height * 0.88 },
    });
    await expect.poll(async () => (await sample()).warmLetters).not.toBe(lit.warmLetters);
    const titleLit = await sample();
    await page.getByRole("button", { name: "Prism", exact: true }).click();
    const matte = await sample();
    for (const rim of [initial, lit, matte]) {
      if (gold) expect(rim.mean, id).toBeGreaterThan(45);
      else {
        expect(rim.warmest, id).toBeGreaterThan(40);
        expect(rim.coolest, id).toBeLessThan(-80);
      }
    }
    for (const name of [initial, titleLit, matte]) {
      if (gold) expect(name.warmLetters, id).toBeGreaterThan(0.7);
      else {
        expect(name.warmLetters, id).toBeGreaterThan(0.08);
        expect(name.coolLetters, id).toBeGreaterThan(0.15);
      }
    }
  }
});

test("Etch toggles independently of the two mutually exclusive foils", async ({ page }) => {
  await page.goto("/works/prism/index.html?mode=3d&card=frieza-gold");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const finishes = page.getByRole("group", { name: "Card finish" });
  await expect(finishes.getByRole("button")).toHaveText(["Prism", "Shatter", "Etch"]);
  const active = finishes.getByRole("button", { pressed: true });
  await expect(active).toHaveText(["Prism", "Etch"]);
  for (const [name, expected] of [
    ["Etch", ["Prism"]],
    ["Etch", ["Prism", "Etch"]],
    ["Shatter", ["Shatter", "Etch"]],
    ["Shatter", ["Etch"]],
    ["Etch", []],
    ["Etch", ["Etch"]],
    ["Prism", ["Prism", "Etch"]],
    ["Prism", ["Etch"]],
    ["Etch", []],
  ] as const) {
    await button(name).click();
    await expect(active).toHaveText([...expected]);
  }
});

test("Contour raises only the hair, ki blast and lightning over Prism", async ({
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
    await button("Etch").click();
    await expect(button("Reveal")).toBeInViewport({ ratio: 1 });
    const box = (await card.boundingBox())!;
    const illuminate = () =>
      card.hover({ position: { x: x * box.width, y: y * box.height } });
    await illuminate();
    const face = () =>
      page.screenshot({
        clip: {
          x: box.x + faceX * box.width - 20,
          y: box.y + faceY * box.height - 20,
          width: 40,
          height: 40,
        },
      });
    // Compare the same print at the same light angle. Each sample is a
    // 96 px square. Sample the two slopes of the blast and two lightning
    // branches separately, keeping the self-lit centre out of the slopes.
    const regions = slug === "frieza-gold"
      ? [[605, 380], [777, 380], [559, 161], [931, 382], [644, 639], [339, 851]]
      : [[660, 118], [901, 288], [523, 891], [302, 1022]];
    const sample = () =>
      card.evaluate((canvas: HTMLCanvasElement, points) => {
        const k = canvas.width / 1060;
        const ctx = canvas.getContext("2d")!;
        return points.map(([cx, cy]) =>
          Array.from(ctx.getImageData((cx - 48) * k, (cy - 48) * k, 96 * k, 96 * k).data),
        );
      }, regions);
    // Warm up readback before comparing WebKit's rounded preview pixels.
    await sample();
    await page.mouse.move(0, 0);
    await illuminate();
    const plain = await card.screenshot();
    const original = await sample();
    const portrait = await face();
    await button("Etch").click();
    await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
    await illuminate();
    expect((await card.screenshot()).equals(plain)).toBe(false);
    expect((await face()).equals(portrait)).toBe(true);
    const changes = (await sample()).map((pixels, i) =>
      pixels.reduce((sum, v, p) => sum + Math.abs(v - original[i][p]), 0) / pixels.length,
    );
    // Last two patches cover the hand and clothing, outside the relief.
    for (const delta of changes.slice(0, -2)) expect(delta).toBeGreaterThan(2);
    for (const delta of changes.slice(-2)) expect(delta).toBeLessThan(0.25);
    await expect(button("Prism")).toHaveAttribute("aria-pressed", "true");
    await button("Etch").click();
    await illuminate();
    expect((await card.screenshot()).equals(plain)).toBe(true);
    await button("Previous card").click();
    await expect(button("Etch")).toBeVisible();
  }
});

test("SSR Etch lights the playing cards and green flares at 2×", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  for (const [slug, name, details, controls] of [
    ["hisoka", "Hisoka",
      // Sample the backs, the suit, the pale paper and the right bevel.
      [[147, 315], [977, 467], [917, 720], [610, 693], [592, 625], [695, 715]],
      [[90, 485], [469, 860], [536, 355]]],
    ["frieza-ruin", "Frieza",
      [[270, 134], [840, 211], [279, 436], [801, 435]],
      [[527, 301], [755, 732], [528, 460]]],
  ] as const) {
    // Level 3D keeps the moving strips off the print. Compare the artwork
    // to the face, clothing and areas outside the raised details.
    await page.goto("/works/prism/index.html?mode=3d&card=" + slug);
    const sample = async () => {
      await button("Zoom " + name + " SSR").click();
      const patches = await page.locator(".detail-area canvas").evaluate(
        (canvas: HTMLCanvasElement, points) => {
          const ctx = canvas.getContext("2d")!;
          return points.map(([x, y]) =>
            Array.from(ctx.getImageData(x - 32, y - 32, 64, 64).data),
          );
        },
        [...details, ...controls],
      );
      await button("Close detail").click();
      return patches;
    };
    const etched = await sample();
    await button("Etch").click();
    const plain = await sample();
    for (const [i, patch] of etched.entries()) {
      const delta = patch.reduce((sum, v, p) => sum + Math.abs(v - plain[i][p]), 0) / patch.length;
      if (i < details.length) expect(delta, slug + " detail " + i).toBeGreaterThan(2);
      else expect(delta, slug + " control " + i).toBeLessThan(0.25);
    }
  }
});

for (const [slug, oldPattern, detail] of [
  ["hisoka-heart", [203, 745], [605, 118]],
  ["frieza-gold", [514, 265], [605, 380]],
] as const) {
  test(`${slug} only shows relief with Etch and never shows decorative lines`, async ({ page, browserName }) => {
    test.slow(
      browserName === "webkit" && process.platform === "linux",
      "Linux WebKit renders every frame of both turns and five Etch fades before comparing pixels",
    );
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date(0) });
    await page.clock.pauseAt(new Date(1000));
    await page.goto("/works/prism/index.html?mode=3d&card=" + slug);
    const card = page.locator(".tilt-card");
    const canvas = card.locator(".face canvas");
    await expect(canvas).toBeVisible();
    const box = (await card.boundingBox())!;
    const sample = (x: number, y: number) =>
      canvas.evaluate((c: HTMLCanvasElement, [x, y]) => {
        const k = c.width / 1060;
        const ctx = c.getContext("2d")!;
        return Array.from(ctx.getImageData((x - 48) * k, (y - 48) * k, 96 * k, 96 * k).data);
      }, [x, y]);
    const difference = (a: number[], b: number[]) =>
      a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
    // Keep the pointer still when changing finishes. At full tilt the moving
    // beam is clear of the old pattern on the left and the rays on the right.
    const select = async (name: string) => {
      await page.getByRole("button", { name, exact: true }).dispatchEvent("click");
      if (name === "Etch") await page.clock.runFor(400);
    };
    await select("Etch");
    await select("Prism");
    for (const [side, x, y] of [[0, ...oldPattern], [1, 878, 1128]]) {
      await card.dispatchEvent("pointermove", {
        isPrimary: true,
        clientX: box.x + box.width * side,
        clientY: box.y + box.height / 2,
      });
      await page.clock.runFor(650);
      await expect.poll(() => card.locator(".tilt-surface").evaluate(
        el => Number((el as HTMLElement).style.getPropertyValue("--dx")),
      )).toBeCloseTo(side ? -1 : 1, 2);
      const plain = await sample(x, y);
      const base = await sample(detail[0], detail[1]);
      for (const finish of ["Prism", "Shatter", "Etch"]) {
        await select(finish);
        // The old concentric arcs crossed the actual lightning. Only Etch
        // should light that patch. The seal rays must stay gone in all modes.
        if (side || slug === "hisoka-heart" || finish !== "Etch") {
          expect(difference(await sample(x, y), plain), finish).toBeLessThan(0.25);
        }
        if (!side) {
          const delta = difference(await sample(detail[0], detail[1]), base);
          if (finish === "Etch") expect(delta, finish).toBeGreaterThan(3);
          else expect(delta, finish).toBeLessThan(0.25);
        }
      }
      await select("Etch");
      await select("Shatter");
      expect(difference(await sample(detail[0], detail[1]), base)).toBeLessThan(0.25);
    }
  });
}

test("Etch alone moves the light across Frieza’s energy without lighting the portrait", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const [slug, detail, portrait] of [
    ["frieza-ruin", [279, 436], [528, 460]],
    ["frieza-gold", [605, 380], [644, 639]],
  ] as const) {
    await page.goto("/works/prism/index.html?mode=3d&card=" + slug);
    const card = page.locator(".tilt-card");
    const canvas = card.locator(".face canvas");
    await expect(canvas).toBeVisible();
    const box = (await card.boundingBox())!;
    const sample = () => canvas.evaluate((c: HTMLCanvasElement, points) => {
      const k = c.width / 1060;
      const ctx = c.getContext("2d")!;
      return points.map(([x, y]) =>
        Array.from(ctx.getImageData((x - 48) * k, (y - 48) * k, 96 * k, 96 * k).data),
      );
    }, [detail, portrait]);
    const difference = (a: number[], b: number[]) =>
      a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
    await page.getByRole("button", { name: "Prism", exact: true }).click();
    const [level, plain] = await sample();
    for (const yaw of [-10, 10]) {
      await card.dispatchEvent("pointermove", {
        isPrimary: true,
        clientX: box.x + box.width * (0.5 + yaw / 40),
        clientY: box.y + box.height / 2,
      });
      await expect.poll(() => card.locator(".tilt-surface").evaluate(el =>
        parseFloat((el as HTMLElement).style.getPropertyValue("--ry")),
      )).toBeCloseTo(yaw, 1);
      const [turned, face] = await sample();
      expect(difference(turned, level), slug).toBeGreaterThan(12);
      expect(difference(face, plain), slug).toBeLessThan(0.25);
    }
  }
});

test("3D relief stays visible through the head-on light angle and eases back", async ({ page, browserName }) => {
  test.slow(
    browserName === "webkit" && process.platform === "linux",
    "Linux WebKit renders each frame of the turn, fade reversal and return to level",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date(0) });
  await page.clock.pauseAt(new Date(1000));
  await page.goto("/works/prism/index.html?mode=3d&card=frieza-ruin");
  const card = page.locator(".tilt-card");
  const surface = card.locator(".tilt-surface");
  const canvas = card.locator(".face canvas");
  await expect(canvas).toBeVisible();
  const box = (await card.boundingBox())!;
  const select = (name: string) =>
    page.getByRole("button", { name, exact: true }).dispatchEvent("click");
  const sample = () => canvas.evaluate((c: HTMLCanvasElement) => {
    // The right green flare is clear of the rainbow beam at this angle.
    const k = c.width / 1060;
    return Array.from(c.getContext("2d")!.getImageData(800*k, 160*k, 84*k, 96*k).data);
  });
  const difference = (a: number[], b: number[]) =>
    a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
  const yaw = () => surface.evaluate(el =>
    parseFloat((el as HTMLElement).style.getPropertyValue("--ry")),
  );
  await select("Prism");
  const raised = await sample();
  // Leave Etch on throughout a fast turn. A single frame should only
  // account for a small part of the flare's total change in brightness.
  await card.dispatchEvent("pointermove", {
    isPrimary: true,
    clientX: box.x + box.width,
    clientY: box.y + box.height / 2,
  });
  let previous = raised;
  let largestStep = 0;
  for (let i = 0; i < 16; i++) {
    await page.clock.fastForward(16);
    const current = await sample();
    largestStep = Math.max(largestStep, difference(previous, current));
    previous = current;
  }
  const travel = difference(raised, previous);
  expect(travel).toBeGreaterThan(10);
  expect(largestStep / travel).toBeLessThan(0.16);
  await card.dispatchEvent("pointerout", { isPrimary: true });
  await page.clock.runFor(750);

  // Reverse a second fade halfway without jumping to either endpoint.
  const depthChange = async () => difference(await sample(), raised);
  await select("Etch");
  expect(await depthChange()).toBeLessThan(0.25);
  await page.clock.runFor(96);
  const early = await depthChange();
  await page.clock.runFor(96);
  const halfway = await depthChange();
  await page.clock.runFor(240);
  const matte = await sample();
  const full = difference(matte, raised);
  expect(full).toBeGreaterThan(2);
  expect(early / full).toBeGreaterThan(0.06);
  expect(early / full).toBeLessThan(0.3);
  expect(halfway / full).toBeGreaterThan(0.4);
  expect(halfway / full).toBeLessThan(0.7);
  await select("Etch");
  await page.clock.runFor(176);
  const interrupted = await sample();
  expect(difference(interrupted, matte) / full).toBeGreaterThan(0.3);
  expect(difference(interrupted, raised) / full).toBeGreaterThan(0.3);
  await select("Etch");
  expect(difference(await sample(), interrupted)).toBeLessThan(0.25);
  await page.clock.runFor(240);
  expect(difference(await sample(), matte)).toBeLessThan(0.25);
  await select("Prism");
  expect(difference(await sample(), matte)).toBeLessThan(0.25);
  await card.dispatchEvent("pointermove", {
    isPrimary: true,
    clientX: box.x + box.width * 0.3685,
    clientY: box.y + box.height * 0.129,
  });
  await page.clock.runFor(650);
  await expect.poll(yaw).toBeCloseTo(-5.26, 0);
  const prism = await sample();
  await select("Etch");
  await page.clock.runFor(400);
  expect(difference(await sample(), prism)).toBeGreaterThan(1);
  await card.dispatchEvent("pointerout", { isPrimary: true });
  await page.clock.runFor(720);
  await expect.poll(yaw).toBe(0);
  expect(difference(await sample(), matte)).toBeGreaterThan(1);
  await select("Etch");
  await page.clock.runFor(400);
  expect(difference(await sample(), matte)).toBeLessThan(0.25);
});

test("3D holds its angle through both transitions and returns to level", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/works/prism/index.html?card=hisoka");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Flat")).toHaveAttribute("aria-pressed", "true");
  await button("3D").click();
  await expect(page).toHaveURL(/mode=3d/);
  const card = page.locator(".tilt-card");
  const surface = card.locator(".tilt-surface");
  const face = card.locator(".face canvas");
  await expect(face).toBeVisible();
  const pose = () =>
    surface.evaluate((el) => {
      const matrix = new DOMMatrix(getComputedStyle(el).transform);
      return [Math.sign(matrix.m13), Math.sign(matrix.m23)];
    });
  const box = (await card.boundingBox())!;
  const point = (fraction: number) => ({
    x: box.x + box.width * fraction,
    y: box.y + box.height * fraction,
  });
  const start = point(0.24);
  const end = point(0.76);
  await page.mouse.move(start.x, start.y);
  await expect.poll(pose).toEqual([1, 1]);
  const reflected = await face.screenshot();
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(pose).toEqual([-1, -1]);
  expect((await face.screenshot()).equals(reflected)).toBe(false);
  await expect(card).toHaveAttribute("aria-busy", "false");
  await expect(card).toHaveAccessibleName("Switch to Hisoka UR");
  await page.mouse.click(end.x, end.y);
  await expect(card).toHaveAttribute("aria-busy", "true");
  const overlay = card.locator(".edition-reveal canvas");
  // The first switch loads the other print on demand. Allow its 10s load
  // budget before checking the animation, which uses the normal timeout.
  await expect(overlay).toBeVisible({ timeout: 10_000 });
  expect(await overlay.boundingBox()).toEqual(await face.boundingBox());
  await page.mouse.click(end.x, end.y);
  await expect(button("Save Hisoka UR PNG")).toBeEnabled();
  await expect(card).toHaveAccessibleName("Switch to Hisoka SSR");
  await expect.poll(pose).toEqual([-1, -1]);
  await page.mouse.move(0, 0);
  await expect.poll(pose).toEqual([0, 0]);
  await button("Etch").click();
  if (isMobile) await card.tap();
  else await card.press("Enter");
  await expect(overlay).toBeVisible();
  await expect(button("Save Hisoka SSR PNG")).toBeEnabled();
  await expect(button("3D")).toHaveAttribute("aria-pressed", "true");
  await button("Flat").click();
  await expect(card).toHaveCount(0);
  await expect(page).toHaveURL(/card=hisoka$/);
  await expect(page.locator("article.hisoka .face canvas")).toBeVisible();
});

test("3D respects reduced motion and still switches on tap or Space", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/works/prism/index.html?mode=3d&card=frieza-gold");
  await expect(page.getByRole("button", { name: "3D" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const card = page.locator(".tilt-card");
  const face = card.locator(".face canvas");
  const level = await face.screenshot();
  await card.hover({ position: { x: 40, y: 40 } });
  expect((await face.screenshot()).equals(level)).toBe(true);
  await expect(card.locator(".tilt-surface")).toHaveCSS(
    "transform",
    /matrix3d\(1, 0, 0, 0, 0, 1, 0, 0,/,
  );
  if (isMobile) await card.tap();
  else await card.press("Space");
  await expect(page).toHaveURL(/card=frieza-ruin$/);
  await expect(page.locator(".edition-reveal")).toHaveCount(0);
  await expect(card).toHaveAccessibleName("Switch to Frieza UR");
});

test("a fixed reflection crosses the print as the right edge tilts away", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  await page.goto("/works/prism/index.html?mode=3d&card=hisoka");
  const card = page.locator(".tilt-card");
  const face = card.locator(".face canvas");
  // Sample in print coordinates so the CSS transform alone cannot pass.
  const scan = () =>
    face.evaluate((el: HTMLCanvasElement) => {
      const inset = 100 * (el.width / 1060);
      const row = el
        .getContext("2d")!
        .getImageData(inset, el.height / 2, el.width - 2 * inset, 1);
      return Array.from(row.data);
    });
  const flat = await scan();
  const centroid = async () => {
    const row = await scan();
    let total = 0,
      moment = 0;
    for (let i = 0; i < row.length; i += 4) {
      const change =
        Math.abs(row[i] - flat[i]) +
        Math.abs(row[i + 1] - flat[i + 1]) +
        Math.abs(row[i + 2] - flat[i + 2]);
      total += change;
      moment += (change * i) / row.length;
    }
    return total ? moment / total : 0.5;
  };
  const box = (await card.boundingBox())!;
  // Stay below the next-card arrow, which overlaps the rim on phones.
  const move = (fraction: number) =>
    page.mouse.move(box.x + box.width * fraction, box.y + box.height * 0.58);
  await move(0.76);
  await expect.poll(centroid).toBeGreaterThan(0.65);
  await move(0.94);
  await expect.poll(centroid).toBeLessThan(0.35);
  await page.mouse.move(0, 0);
  await expect.poll(scan).toEqual(flat);
});

test("Flat and 3D preserve the layout in collection and inspect views", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const sizes = isMobile
    ? [
        [320, 568],
        [390, 844],
        [667, 375],
      ]
    : [
        [1440, 900],
        [1920, 1200],
        [844, 390],
      ];
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const geometry = () =>
    page
      .locator(
        ".face:visible, .under:visible, .card-arrow:visible, header button:visible, footer button:visible",
      )
      .evaluateAll((elements) =>
        elements.map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [x, y, width, height];
        }),
      );
  for (const route of ["scene=hisoka", "card=hisoka-heart"]) {
    await page.goto("/works/prism/index.html?" + route);
    await expect(page.locator(".face canvas").first()).toBeVisible();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const count = isMobile || route.startsWith("card") ? 1 : 2;
      await expect(page.locator(".face:visible")).toHaveCount(count);
      const flat = await geometry();
      await button("3D").click();
      await expect(page.locator(".tilt-card")).toHaveCount(count);
      expect(await geometry()).toEqual(flat);
      await page
        .locator(".tilt-card")
        .first()
        .hover({ position: { x: 20, y: 20 } });
      await button("Flat").click();
      expect(await geometry()).toEqual(flat);
    }
  }
});

test("both 3D prints tilt independently and swap in place", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/works/prism/index.html?mode=3d&scene=hisoka");
  const pair = page.locator(".tilt-card");
  await expect(pair).toHaveCount(2);
  const left = pair.first();
  const right = pair.last();
  const boxes = () => Promise.all([left.boundingBox(), right.boundingBox()]);
  const initial = await boxes();
  const surface = right.locator(".tilt-surface");
  const resting = await surface.boundingBox();
  const position = { x: 70, y: 60 };
  await right.hover({ position });
  await expect.poll(() => surface.boundingBox()).not.toEqual(resting);
  expect(await left.locator(".tilt-surface").boundingBox()).toEqual(initial[0]);
  await right.click({ position });
  await expect(pair.locator(".edition-reveal canvas")).toHaveCount(2);
  await expect(right).toHaveAccessibleName("Switch to Hisoka UR");
  await expect(left).toHaveAccessibleName("Switch to Hisoka SSR");
  await expect(left.locator(".face canvas")).toBeVisible();
  await expect(right.locator(".face canvas")).toBeVisible();
  expect(await boxes()).toEqual(initial);
  await page.getByRole("button", { name: "Flat" }).click();
  expect(await page.locator(".hisoka-heart .face").boundingBox()).toEqual(
    initial[0],
  );
  expect(await page.locator(".hisoka .face").boundingBox()).toEqual(initial[1]);
});

test("inspect the print at 2× without changing editions or losing focus", async ({
  page,
}) => {
  await page.goto("/works/prism/index.html?card=hisoka-heart");
  const zoom = page.getByRole("button", { name: "Zoom Hisoka UR" });
  await zoom.click();
  const detail = page.getByRole("dialog", { name: "Hisoka UR detail" });
  await expect(detail).toBeVisible();
  const area = detail.getByRole("region");
  await expect(area).toBeFocused();
  const position = () => area.evaluate((el) => el.scrollLeft);
  const initial = await position();
  expect(initial).toBeGreaterThan(0);
  await area.press("ArrowRight");
  await expect.poll(position).toBeGreaterThan(initial);
  await detail.getByRole("button", { name: "Frame" }).click();
  await expect.poll(position).toBe(0);
  await detail.getByRole("button", { name: "Seal" }).click();
  await expect.poll(position).toBeGreaterThan(initial);
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(page).toHaveURL(/card=hisoka-heart$/);
  await expect(zoom).toBeVisible();
  await page.getByRole("button", { name: "How to use the archive" }).click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/card=hisoka-heart$/);
});

test("Etch keeps the SSR selected and carries the finish to Studio", async ({
  page,
}) => {
  await page.goto("/works/prism/index.html?card=frieza-ruin");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const studio = page.getByRole("link", { name: "Studio" });
  const prism = await button("Prism").boundingBox();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/card=frieza-ruin$/);
  await button("HISOKA").click();
  await expect(button("Save Hisoka SSR PNG")).toBeEnabled();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  expect(await button("Prism").boundingBox()).toEqual(prism);
  await studio.click();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await button("Etch").click();
  await button("Prism").click();
  await page.getByRole("link", { name: "Archive" }).click();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await studio.click();
  await expect(page.locator(".finish[aria-pressed=true]")).toHaveCount(0);
});

test("retry a failed print without clearing the Studio draft", async ({
  page,
}) => {
  await page.goto("/works/prism/index.html?studio");
  await page.getByLabel("Upload image").setInputFiles(await localImage(page));
  await expect(page.getByText("art.png")).toBeVisible();
  await page.route("**/prism/hisoka.webp", (route) => route.abort());
  await page.getByRole("link", { name: "Archive" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Hisoka SSR print unavailable",
  );
  await page.unroute("**/prism/hisoka.webp");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(
    page.getByRole("button", { name: "Save Hisoka SSR PNG" }),
  ).toBeEnabled();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("link", { name: "Studio" }).click();
  await expect(page.getByText("art.png")).toBeVisible();
});

test("character controls receive taps in a landscape header", async ({
  page,
}) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/works/prism/index.html");
  await page.getByRole("button", { name: "FRIEZA" }).click();
  await expect(page.locator(".frieza-ruin canvas")).toBeVisible();
});

test("a stalled image allows retry without reloading", async ({ page }) => {
  await page.clock.install();
  let release!: () => void;
  const stall = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/prism/hisoka.webp",
    async (route) => {
      await stall;
      await route.abort().catch(() => {});
    },
    { times: 1 },
  );
  try {
    const started = page.waitForRequest("**/prism/hisoka.webp");
    await page.goto("/works/prism/index.html?card=hisoka", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.getByText("Loading SSR…")).toBeVisible();
    await started;
    await page.clock.fastForward(11000);
    await expect(page.getByRole("button", { name: "Reveal" })).toBeDisabled();
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.locator(".hisoka canvas")).toBeVisible();
    await expect(page.getByRole("button", { name: "Reveal" })).toBeEnabled();
  } finally {
    release();
  }
});

test("Etch applies Contour directly across characters and views", async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/works/prism/index.html?card=hisoka-heart");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const card = page.locator("article.hisoka-heart .face canvas");
  await expect(card).toBeVisible();

  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: "UR engraving" })).toHaveCount(0);
  for (const name of ["Contour", "Filigree", "Deco", "Classic"]) {
    await expect(button(name)).toHaveCount(0);
  }
  await button("3D").click();
  await button("FRIEZA").click();
  await expect(button("Save Frieza UR PNG")).toBeEnabled();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await button("Flat").click();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await expect(button("Etch")).toBeInViewport({ ratio: 1 });
});

test("Hisoka's silver heart is optically centered inside the ring", async ({
  page,
}) => {
  await page.goto("/works/prism/index.html?card=hisoka-heart");
  await page.getByRole("button", { name: "Etch", exact: true }).click();
  await page.getByRole("button", { name: "Prism", exact: true }).click();
  await page.getByRole("button", { name: "Zoom Hisoka UR" }).click();
  // Read the matte print at export resolution, inside the 72 px inner rim.
  const offset = await page.locator(".detail-area canvas").evaluate(
    (canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(878 - 70, 1298 - 70, 140, 140);
      let dx = 0, dy = 0, count = 0;
      for (let i = 0; i < data.length / 4; i++) {
        const x = (i % 140) - 69.5;
        const y = Math.floor(i / 140) - 69.5;
        if (x * x + y * y >= 70 * 70 || data[i * 4 + 2] < 100) continue;
        dx += x;
        dy += y;
        count++;
      }
      return Math.hypot(dx, dy) / count;
    },
  );
  expect(offset).toBeLessThan(1);
});

for (const { id, motif, region, pointerX } of [
  { id: "hisoka", motif: "playing cards", region: [838, 653, 151, 130], pointerX: 0.12 },
  { id: "frieza-ruin", motif: "green flares", region: [761, 342, 171, 177], pointerX: 0.92 },
  { id: "hisoka-heart", motif: "locks", region: [585, 55, 225, 125], pointerX: 0.85 },
  { id: "frieza-gold", motif: "ki blast", region: [553, 242, 276, 276], pointerX: 0.35 },
]) {
  test(`Contour holds after the sweep and relights the ${motif}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date(0) });
    await page.clock.pauseAt(new Date(1000));
    await page.goto(`/works/prism/index.html?card=${id}`);
    const card = page.locator(".face canvas");
    await expect(card).toBeVisible();
    const sample = () =>
      card.evaluate((c: HTMLCanvasElement, [x, y, w, h]) => {
        const k = c.width / 1060;
        const tile = document.createElement("canvas");
        tile.width = tile.height = 64;
        const ctx = tile.getContext("2d")!;
        ctx.drawImage(c, x * k, y * k, w * k, h * k, 0, 0, 64, 64);
        return Array.from(ctx.getImageData(0, 0, 64, 64).data);
      }, region);
    const difference = (a: number[], b: number[]) =>
      a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("Etch").dispatchEvent("click");
    await page.clock.fastForward(1600);
    const plain = await sample();

    await button("Etch").dispatchEvent("click");
    await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
    // WebKit rounds some channels by one level when reducing to 64 × 64.
    expect(difference(await sample(), plain)).toBeLessThan(0.25);
    await page.clock.fastForward(600);
    const sweep = await sample();
    await page.clock.fastForward(900);
    const held = await sample();
    expect(difference(sweep, held)).toBeGreaterThan(1);
    expect(difference(held, plain)).toBeGreaterThan(5);
    const box = (await card.boundingBox())!;
    await card.dispatchEvent("pointermove", {
      clientX: box.x + box.width * pointerX,
      clientY: box.y + box.height * 0.2,
    });
    await page.clock.fastForward(40);
    const moved = await sample();
    await card.dispatchEvent("pointerout");
    await page.clock.fastForward(500);
    expect(difference(moved, held)).toBeGreaterThan(8);
    expect(difference(await sample(), moved)).toBeLessThan(1);
    if (motif === "ki blast") {
      // Opposite sides of the raised blast respond to the change of light.
      function violet(tile: number[], x: number) {
        let sum = 0;
        for (let y = 17; y < 36; y++) {
          for (let i = x; i < x + 13; i++) {
            const p = (y * 64 + i) * 4;
            sum += (tile[p] + tile[p + 2]) / 2;
          }
        }
        return sum / (19 * 13);
      }
      expect(violet(moved, 9)).toBeGreaterThan(violet(held, 9) + 10);
      expect(violet(held, 42)).toBeGreaterThan(violet(moved, 42) + 10);
      // A white specular spot would lift green in the violet upper shell.
      // The pale centre should remain the brightest part of the charge.
      for (const tile of [held, moved]) {
        const centre = tile[(32 * 64 + 32) * 4 + 1];
        let peak = 0;
        for (let y = 7; y < 16; y++) {
          for (let x = 19; x < 45; x++) peak = Math.max(peak, tile[(y * 64 + x) * 4 + 1]);
        }
        expect(peak).toBeLessThan(centre);
      }
    }
  });
}

test("Studio builds, paints and erases local relief and exports the same print", async ({
  page,
  isMobile,
}) => {
  await page.goto("/works/prism/index.html?studio");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const slider = (name: string) => page.getByRole("slider", { name });
  const auto = page.getByRole("switch", { name: "Auto" });
  const canvas = page.locator(".proof canvas");
  const sample = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const mark = async () => {
    const overlay = page.locator(".stroke-overlay");
    if (isMobile) await overlay.tap();
    else {
      const box = (await overlay.boundingBox())!;
      const y = box.y + box.height / 2;
      await page.mouse.move(box.x + box.width * 0.25, y);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.75, y, { steps: 8 });
      await page.mouse.up();
    }
  };

  await page.getByLabel("Upload image").setInputFiles(await localImage(page));
  await expect(page.getByText("art.png")).toBeVisible();
  await button("Etch").click();
  await expect(button("Relief")).toHaveAttribute("aria-pressed", "true");
  await expect(auto).toBeChecked();
  const contours = await sample();
  // Switching foils must keep the editable relief and its settings.
  await button("Prism").click();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await expect(auto).toBeChecked();
  expect((await sample()) === contours).toBe(false);
  await button("Shatter").click();
  await button("Layout").click();
  await button("Relief").click();
  await expect(button("Shatter")).toHaveAttribute("aria-pressed", "true");
  await button("Shatter").click();
  expect((await sample()) === contours).toBe(true);
  await auto.click();
  const flat = await sample();
  expect(contours === flat).toBe(false);
  await button("Brush").click();
  await mark();
  const raised = await sample();
  expect(raised === flat).toBe(false);
  await button("Erase").click();
  await slider("Brush size").press("End");
  await mark();
  expect((await sample()) === flat).toBe(true);
  await button("Undo").click();
  expect((await sample()) === raised).toBe(true);
  await slider("Depth").press("Home");
  expect((await sample()) === flat).toBe(true);
  await slider("Depth").press("End");
  const deep = await sample();
  expect(deep === raised).toBe(false);
  await slider("Reflection").press("Home");
  const final = await sample();
  expect(final === deep).toBe(false);

  const exportPng = async (name: string) => {
    const download = page.waitForEvent("download");
    await button(name).click();
    return readFile(await (await download).path());
  };
  const file = await exportPng("Export PNG");
  expect(file.equals(Buffer.from(final.split(",")[1], "base64"))).toBe(true);
  await button("Preview").click();
  await button("Reveal").click();
  const front = await exportPng("Save Front PNG");
  expect(front.equals(file)).toBe(true);
  await page.getByRole("link", { name: "Studio" }).click();
  await expect(auto).not.toBeChecked();
  await expect(slider("Depth")).toHaveValue("100");
  await expect(slider("Reflection")).toHaveValue("0");
  await button("Clear strokes").click();
  await expect(button("Undo")).toBeDisabled();
  expect((await sample()) === final).toBe(false);
});

test("Studio keeps relief edits separate on the two sides", async ({ page }) => {
  await page.goto("/works/prism/index.html?studio");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const depth = page.getByRole("slider", { name: "Depth" });
  await button("Relief").click();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  await depth.press("End");
  await button("Preview").click();
  await page.getByLabel("Upload card back").setInputFiles(await localImage(page));
  await button("Back").click();
  await button("Relief").click();
  await expect(depth).toHaveValue("55");
  await depth.press("Home");
  await button("Front").click();
  await button("Relief").click();
  await expect(depth).toHaveValue("100");
  await button("Back").click();
  await button("Relief").click();
  await expect(depth).toHaveValue("0");
  await button("Reset").click();
  await button("Relief").click();
  await expect(depth).toHaveValue("55");
});
