// Encode the room views and product photos once per build, never per visit.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import spec from "./src/images.json" with { type: "json" };

const out = "public/optimized";
await mkdir(out, { recursive: true });
const encode = (image, name, quality) =>
  image
    .avif({ quality, effort: 5, chromaSubsampling: "4:2:0" })
    .toFile(`${out}/${name}.avif`);

// Generate both formats directly from the masters. Keep the whole frame
// so the interactive silhouettes stay registered with each piece.
for (const name of ["room", "portrait"]) {
  const { widths } = spec[name];
  const image = sharp(`artwork/${name}.png`);
  await Promise.all([
    image
      .clone()
      .webp({ quality: 93, effort: 6 })
      .toFile(`public/${name}.webp`),
    ...widths.map((width) =>
      image
        .clone()
        .resize(width)
        .avif({ quality: 70, effort: 5, chromaSubsampling: "4:4:4" })
        .toFile(`${out}/${name}-${width}.avif`),
    ),
  ]);
}

await encode(
  sharp("public/morning.webp").resize(spec.morning.widths[0]),
  `morning-${spec.morning.widths[0]}`,
  51,
);

await Promise.all(
  [0, 1, 2, 3].flatMap((id) =>
    spec.product.widths.map((width) =>
      encode(sharp(`public/${id}.webp`).resize(width), id + "-" + width, 60),
    ),
  ),
);

// Small, true-to-material swatches let visitors choose without fetching
// all three full-bleed photographs.
for (const [name, left, top] of [
  ["linen", 1120, 340],
  ["wool", 1180, 340],
  ["oak", 980, 110],
]) {
  const photo = sharp(`artwork/${name}.png`);
  await Promise.all([
    photo.clone().webp({ quality: 90 }).toFile(`public/${name}.webp`),
    photo
      .clone()
      .extract({ left, top, width: 176, height: 176 })
      .resize(112)
      .webp({ quality: 86 })
      .toFile(`${out}/${name}-sample.webp`),
    ...spec.material.widths.map((width) =>
      encode(photo.clone().resize(width), `${name}-${width}`, 63),
    ),
  ]);
}

// Small colour references for the model's individual upholstery panels,
// turned paper shade and wooden parts. Only load one on interaction.
for (const [id, name] of ["chair", "table", "lamp", "sofa"].entries()) {
  await sharp(`public/${id}.webp`)
    .resize(384)
    .webp({ quality: 86 })
    .toFile(`${out}/${name}-tones.webp`);
}

// Bake small, neutral fabric and wood grain maps. Removing broad lighting
// from the source lets the 3D scene supply light from its own window.
// Crop only uninterrupted material, away from seams and cast shadows.
// The tabletop is foreshortened in the photo and expands in local UVs.
for (const [kind, source, left, top, width, height] of [
  ["chair", "public/0.webp", 321, 306, 141, 141],
  ["table", "public/1.webp", 118, 258, 380, 47],
  ["sofa", "public/3.webp", 340, 346, 185, 69],
  ["lamp", "artwork/lamp-detail.png", 494, 584, 90, 32],
]) {
  const { data: luma, info: raw } = await sharp(source)
    .extract({ left, top, width, height })
    .resize(kind === "table" ? 384 : 256, kind === "sofa" ? 96 : 256, {
      fit: "fill",
    })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const light = await sharp(luma, { raw })
    .blur(kind === "table" ? 18 : 7)
    .greyscale()
    .raw()
    .toBuffer();
  const detail = Float32Array.from(
    luma,
    (v, i) => (v - light[i]) / Math.max(32, light[i]),
  );
  const rms = Math.sqrt(detail.reduce((s, d) => s + d * d, 0) / detail.length);
  const pixels = Uint8ClampedArray.from(
    detail,
    (value) => 128 + (value * 32) / Math.max(0.001, rms),
  );
  await sharp(Buffer.from(pixels), { raw })
    .webp({ quality: 89 })
    .toFile(`${out}/${kind}-grain.webp`);
}

await sharp("artwork/studio-plate.png")
  .resize(1280)
  .webp({ quality: 86 })
  .toFile(`${out}/studio-plate.webp`);
