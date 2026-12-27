import { expect, test } from "@playwright/test";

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

test("Studio plays both ways and previews local images in Demo", async ({
  page,
}) => {
  await page.goto("/works/prism/index.html");
  await page.getByRole("link", { name: "Studio" }).click();
  const canvas = page.locator("article:visible canvas");
  const slider = page.getByRole("slider");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(canvas).toHaveAttribute("data-engine", /^(vgpu|canvas)$/);
  const first = await canvas.screenshot();
  await slider.fill("500");
  expect(
    (await page.locator(".edition-reveal canvas").screenshot()).equals(first),
  ).toBe(false);
  await button("Reveal").click();
  await expect(slider).toHaveValue("1000");
  const last = await canvas.screenshot();
  expect(last.equals(first)).toBe(false);
  await button("Reveal").click();
  await expect(slider).toHaveValue("0");
  await button("Neon").click();
  await expect(button("Neon")).toHaveAttribute("aria-pressed", "true");
  for (const [rarity, file] of [
    ["SSR", first],
    ["UR", last],
  ] as const) {
    await page.getByLabel("Choose image " + rarity).setInputFiles({
      name: "print.png",
      mimeType: "image/png",
      buffer: file,
    });
    await expect(page.getByText("Replace " + rarity)).toBeVisible();
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await button("Preview in Demo").click();
  await expect(page.getByRole("heading", { name: "Your cards" })).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  await expect(button("Pause")).toBeVisible();
  await expect(slider).toHaveValue("1000");
  await button("Reveal").click();
  await expect(slider).toHaveValue("0");
  await page.getByRole("link", { name: "Studio" }).click();
  await page.getByRole("link", { name: "Demo" }).click();
  await button("FRIEZA").click();
  await page.getByRole("link", { name: "Studio" }).click();
  await expect(button("Preview in Demo")).toBeEnabled();
  await expect(button("Neon")).toHaveAttribute("aria-pressed", "true");
  await button("Restore samples").click();
  await expect(slider).toHaveValue("0");
  await page.getByRole("link", { name: "Demo" }).click();
  await expect(page.locator("article.frieza-ruin canvas")).toBeVisible();
});

test("one Studio image supports both finishes, inspection and local export", async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || request.url().endsWith(".webp"))
      requests.push(request.url());
  });
  await page.goto("/works/prism/index.html?studio");
  const image = page.getByLabel("Choose image SSR");
  await image.setInputFiles("sites/prism/public/hisoka.webp");
  await expect(page.getByText("Replace SSR")).toBeVisible();
  const title = page.getByLabel("Card name");
  await title.fill("Nova");
  await title.press("Enter");
  await expect(button("Save Nova SSR PNG")).toBeEnabled();
  const reveal = button("Reveal");
  await expect(reveal.locator("svg")).toHaveCount(0);
  const box = await reveal.boundingBox();
  await reveal.click();
  const card = page.locator("article.custom-ur canvas");
  await expect(card).toBeVisible();
  await expect(reveal).toBeInViewport({ ratio: 1 });
  expect(await reveal.boundingBox()).toEqual(box);
  const prism = await card.screenshot();
  await card.hover({ position: { x: 18, y: 54 } });
  await expect
    .poll(async () => (await card.screenshot()).equals(prism))
    .toBe(false);
  await page.getByRole("switch", { name: "Foil" }).click();
  const matte = await card.screenshot();
  await button("Shatter").click();
  expect((await card.screenshot()).equals(matte)).toBe(false);
  await button("Etch").click();
  await expect(button("Etch")).toHaveAttribute("aria-pressed", "true");
  const saved = page.waitForEvent("download");
  await button("Save Nova UR PNG").click();
  expect((await saved).suggestedFilename()).toBe("badass-custom-ur.png");
  await button("Previous card").click();
  await expect(button("Etch")).toHaveCount(0);
  await expect(button("Save Nova SSR PNG")).toBeEnabled();
  if (!isMobile) {
    await button("Compare").click();
    await expect(page.locator("article:visible canvas")).toHaveCount(2);
    await button("Inspect Nova UR").click();
  }
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(requests).toEqual([]);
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
    if (/\/prism\/.*\.webp$/.test(request.url())) artwork.push(request.url());
  });
  await page.goto("/works/prism/index.html?lab");
  await expect(page).toHaveURL(/studio/);
  await expect(page.getByRole("heading", { name: "Studio" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Character" })).toHaveCount(0);
  await expect(page.locator("article.custom-ssr canvas")).toBeVisible();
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
  const slider = page.getByRole("slider");
  await expect(slider).toBeEnabled();
  await expect(slider).toHaveValue("0");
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
  await page.getByRole("link", { name: "Demo" }).click();
  await expect(page).toHaveURL(/card=frieza-gold$/);
  await expect(page.locator("article.frieza-gold canvas")).toBeVisible();
  await expect(button("Shatter")).toHaveAttribute("aria-pressed", "true");
});

test("Reveal keeps its label and position in both directions", async ({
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
    await expect(reveal.locator("svg")).toHaveCount(0);
    const initial = await reveal.boundingBox();
    for (const target of [ur, ssr]) {
      await reveal.click();
      const overlay = page.locator(".edition-reveal canvas");
      await expect(overlay).toHaveAttribute("data-engine", /^(vgpu|canvas)$/);
      await expect(reveal).toBeDisabled();
      await expect(reveal).toHaveText("Reveal");
      const source = page.locator("article:visible canvas");
      expect(await overlay.boundingBox()).toEqual(await source.boundingBox());
      await expect(page.locator(".reveal-stage")).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp("card=" + target + "$"));
      await expect(overlay).toHaveCount(0);
      await expect(page.locator("article." + target + " canvas")).toBeVisible();
      await expect(reveal).toBeEnabled();
      expect(await reveal.boundingBox()).toEqual(initial);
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
