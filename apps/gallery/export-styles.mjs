// Read the static export so the single-file editions use the same fonts as Next.
import { readFileSync } from "node:fs";

const out = new URL("./out/", import.meta.url);
export const html = readFileSync(
  new URL("sites/between-worlds/index.html", out),
  "utf8",
);
export const licenses = readFileSync(new URL("font-licenses.txt", out), "utf8");

const sheets = html.matchAll(/<link [^>]*href="\/([^"]+\.css)"/g);
const hosted = Array.from(sheets, ([, path]) => {
  const file = new URL(path, out);
  return readFileSync(file, "utf8").replace(
    /url\(["']?([^"')]+\.woff2)["']?\)/g,
    (_, src) => {
      const font = new URL(
        src.replace(/^\//, ""),
        src.startsWith("/") ? out : file,
      );
      return "url(/" + font.href.slice(out.href.length) + ")";
    },
  );
}).join("\n");

export const fontFaces = hosted.match(/@font-face\s*\{[^}]*\}/g) ?? [];
for (const family of ["DM Sans", "Newsreader"]) {
  if (
    !fontFaces.some(
      (rule) => rule.includes(family) && rule.includes(".woff2"),
    )
  ) {
    throw new Error(`Missing ${family} font in the Next.js export`);
  }
}

// Only the offline story needs embedded files.
export const styles = hosted.replace(
  /url\(\/([^)]+\.woff2)\)/g,
  (_, path) => "url(data:font/woff2;base64," + readFileSync(new URL(path, out), "base64") + ")",
);
