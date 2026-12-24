// Read the static export so the single-file editions use the same fonts as Next.
import { readFileSync } from "node:fs";

const out = new URL("./out/", import.meta.url);
export const html = readFileSync(
  new URL("sites/in-motion/index.html", out),
  "utf8",
);
export const licenses = readFileSync(new URL("font-licenses.txt", out), "utf8");

const sheets = html.matchAll(/<link [^>]*href="\/([^"]+\.css)"/g);
export const styles = Array.from(sheets, ([, path]) => {
  const file = new URL(path, out);
  return readFileSync(file, "utf8").replace(
    /url\(["']?([^"')]+\.woff2)["']?\)/g,
    (_, src) => {
      const font = new URL(
        src.replace(/^\//, ""),
        src.startsWith("/") ? out : file,
      );
      return "url(data:font/woff2;base64," + readFileSync(font, "base64") + ")";
    },
  );
}).join("\n");

export const fontFaces = styles.match(/@font-face\s*\{[^}]*\}/g) ?? [];
for (const family of ["DM Sans", "Newsreader"]) {
  if (
    !fontFaces.some(
      (rule) => rule.includes(family) && rule.includes("data:font/woff2"),
    )
  ) {
    throw new Error(`Missing ${family} font in the Next.js export`);
  }
}
