import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts, loadImage, Path2D } from "@napi-rs/canvas";
import sharp from "sharp";
import { cards, drawPlate, height, width } from "./src/print.ts";

globalThis.Path2D = Path2D;
for (const [family, file] of [
  ["Anton", "@fontsource/anton/files/anton-latin-400-normal.woff2"],
  [
    "DM Sans Variable",
    "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  ],
]) {
  const path = fileURLToPath(import.meta.resolve(file));
  if (!GlobalFonts.registerFromPath(path, family))
    throw new Error(`Cannot load ${family} for card thumbnails`);
}

function thumbnail(image, name) {
  return image
    .resize(310)
    .webp({ quality: 84 })
    .toFile(`public/thumbs/${name}.webp`);
}

await mkdir("public/thumbs", { recursive: true });
// Reuse the two full-size drawing surfaces across all editions.
const ctx = createCanvas(width, height).getContext("2d");
const trim = createCanvas(width, height).getContext("2d");
for (const card of cards) {
  const source = `public/${card.id}.webp`;
  // Portraits and the backdrop use the plain art.
  await thumbnail(sharp(source), card.id);

  ctx.reset();
  trim.reset();
  drawPlate(card, await loadImage(source), ctx, trim);
  await thumbnail(
    sharp(ctx.canvas.data(), { raw: { width, height, channels: 4 } }),
    `${card.id}-card`,
  );
}
