// Keep the downloadable file independent of Next's router and chunk loader.
// Bundle the same page and embed the CSS and fonts from the static export.
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

const { outputFiles } = await build({
  stdin: {
    contents: `
      import { createRoot } from "react-dom/client";
      import Home from "./app/(in-motion)/home";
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
const html = readFileSync("out/sites/in-motion/index.html", "utf8");
const stylesheets = [...html.matchAll(/<link [^>]*href="(\/[^"]+\.css)"/g)];
const styles = stylesheets
  .map(([, path]) => "out" + path)
  .map((file) =>
    readFileSync(file, "utf8").replace(
      /url\(["']?([^"')]+\.woff2)["']?\)/g,
      (_, path) => {
        const font = resolve(dirname(file), path);
        return (
          "url(data:font/woff2;base64," + readFileSync(font, "base64") + ")"
        );
      },
    ),
  )
  .join("\n");

const require = createRequire(import.meta.url);
const licenses = ["newsreader", "dm-sans"]
  .map((name) =>
    readFileSync(
      require.resolve(`@fontsource-variable/${name}/LICENSE`),
      "utf8",
    ),
  )
  .join("\n");
writeFileSync("out/font-licenses.txt", licenses);

const title = html.match(/<title>.*?<\/title>/)[0];
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/index.html",
  `<!doctype html>
<html lang="en">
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
