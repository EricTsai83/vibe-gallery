// Keep the downloadable file independent of Next's router and chunk loader.
// Bundle the same page and embed the CSS and fonts from the static export.
import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { html, styles, licenses, fontFaces } from "./export-styles.mjs";

const { outputFiles } = await build({
  stdin: {
    contents: `
      import { createRoot } from "react-dom/client";
      import Home from "@vibe-gallery/in-motion";
      createRoot(document.body).render(<Home />);
    `,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  loader: { ".css": "empty" },
  bundle: true,
  minify: true,
  write: false,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
});

const script = outputFiles[0].text.replace(
  /\/in-motion\/[-\w]+\.webp/g,
  (path) => "data:image/webp;base64," + readFileSync("out" + path, "base64"),
);

// Forma is a separate HTML document, so it needs its own copy of the face.
const forma = "works/forma/style.css";
if (existsSync("public/" + forma)) {
  const dmSans = fontFaces.filter((rule) => rule.includes("DM Sans"));
  writeFileSync(
    "out/" + forma,
    [...dmSans, readFileSync("public/" + forma, "utf8")].join("\n"),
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
<style>${styles}</style>
<script type="text/plain">${licenses}</script>
</head>
<body><script>${script.replaceAll("</script", "<\\/script")}</script></body>
</html>`,
);
