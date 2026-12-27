// The static export has no image optimizer at request time. Keep the originals
// available for the full-size details view and the repository README.
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import sharp from "sharp";
import widths from "./preview-widths.json" with { type: "json" };
import details from "./app/work-details.json" with { type: "json" };
import { previewPath } from "./app/preview.ts";
import { htmlProjects } from "./app/works.ts";
import { collection } from "./app/catalog.ts";

async function preview(src, width, path) {
  const target = "public" + path;
  await mkdir(dirname(target), { recursive: true });
  await sharp("public" + src)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 83 })
    .toFile(target);
}

const works = htmlProjects("public/works");
for (const { cover } of collection(works, details)) {
  if (!cover?.startsWith("/gallery/")) continue;
  await Promise.all(
    widths.map((width) =>
      preview(cover, width, previewPath({ src: cover, width })),
    ),
  );
}

for (const name of ["golden-crane-day", "golden-crane-night", "crane-pine"]) {
  await preview(`/gallery/${name}.webp`, 900, `/previews/${name}.webp`);
}
