import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { defineConfig } from "vite";

const resolve = createRequire(import.meta.url).resolve;
const artwork: Record<string, string> = {
  MOON: "moon",
  TECH: "tech",
  FANTASY: "forest-bend",
  CREW: "crew",
  TRAVELER: "traveler",
  BROADSIDE: "stag",
  STAG: "stag-rear",
  CANOE: "canoe",
};

function embedFonts() {
  let css = "";
  let licenses = "";
  for (const [face, name, style] of [
    ["Serif", "newsreader", "normal"],
    ["Body", "dm-sans", "normal"],
    ["Script", "newsreader", "italic"],
  ]) {
    const pkg = `@fontsource-variable/${name}`;
    const path = resolve(`${pkg}/files/${name}-latin-wght-${style}.woff2`);
    const font = readFileSync(path, "base64");
    css += `@font-face{font-family:${face};font-weight:100 900;src:url(data:font/woff2;base64,${font}) format("woff2")}\n`;
    if (style === "normal") licenses += readFileSync(resolve(`${pkg}/LICENSE`), "utf8") + "\n";
  }
  return { css, licenses };
}

export default defineConfig({
  base: "./",
  plugins: [{
    name: "in-motion-standalone",
    transformIndexHtml(html) {
      const { css, licenses } = embedFonts();
      const styles = css + readFileSync("site.css", "utf8");
      // The three animation scripts share one scope and must run in order.
      const scripts = ["journey.js", "scene.js", "street.js"]
        .map(file => readFileSync(file, "utf8"))
        .join("\n");
      return html
        .replace(/([A-Z]+)_IMAGE/g, (_, key: string) => {
          const data = readFileSync(artwork[key] + ".webp", "base64");
          return "data:image/webp;base64," + data;
        })
        .replace("</head>", () => `<style>${styles}</style><!--${licenses}--></head>`)
        .replace("</body>", () => `<script>${scripts}</script></body>`);
    },
  }],
});
