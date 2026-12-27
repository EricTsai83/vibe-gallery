import { mkdir, readdir } from "node:fs/promises";
import sharp from "sharp";

// The largest portrait is 60 CSS pixels wide at 255% zoom.
await mkdir("public/thumbs", { recursive: true });
await Promise.all(
  (await readdir("public"))
    .filter((name) => name.endsWith(".webp"))
    .map((name) =>
      sharp(`public/${name}`)
        .resize(310)
        .webp({ quality: 84 })
        .toFile(`public/thumbs/${name}`),
    ),
);
