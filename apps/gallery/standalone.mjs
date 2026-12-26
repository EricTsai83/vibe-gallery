// Keep the downloadable file independent of Next's router and chunk loader.
// Bundle the same page and embed the CSS and fonts from the static export.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { html, styles, licenses, fontFaces } from "./export-styles.mjs";

// Reuse the independent Vite entry. The offline copy has no asset server.
const dist = new URL(
  "./",
  import.meta.resolve("@vibe-gallery/in-motion/dist/index.html"),
);
const manifest = JSON.parse(
  readFileSync(new URL(".vite/manifest.json", dist), "utf8"),
);
const entry = new URL(manifest["index.html"].file, dist);
const script = readFileSync(entry, "utf8");
const artwork = Object.fromEntries(
  readdirSync(dist)
    .filter((file) => file.endsWith(".webp"))
    .map((file) => [
      file,
      "data:image/webp;base64," + readFileSync(new URL(file, dist), "base64"),
    ]),
);

// Link to the gallery’s cached fonts from HTML so Vite's content-hashed assets stay immutable.
const dmSans = fontFaces.filter((rule) => rule.includes("DM Sans")).join("\n");
for (const slug of ["forma", "phase-shift"]) {
  const path = "out/works/" + slug + "/index.html";
  const document = readFileSync(path, "utf8");
  writeFileSync(
    path,
    document.replace("</head>", () => `<style>${dmSans}</style></head>`),
  );
}

// Preserve the generated next/font variable classes without loading Next's runtime.
const root = html.match(/<html\b[^>]*>/)[0];
const title = html.match(/<title>.*?<\/title>/)[0];
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/index.html",
  `<!doctype html>
${root}
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${title}
<style>${styles}
.in-motion .scene-actions button {display:none}</style>
<script type="text/plain">${licenses}</script>
</head>
<body>
<div id="root"></div>
<script id="artwork" type="application/json">${JSON.stringify(artwork).replaceAll("<", "\\u003c")}</script>
<script type="module">${script.replaceAll("</script", "<\\/script")}</script></body>
</html>`,
);
