// Capture the same static export that is deployed. Only the publish job can
// write to GitHub. No browser runs during a visitor's request or a Vercel build.
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { collection } from "./app/catalog.ts";
import { htmlProjects } from "./app/works.ts";
import details from "./app/work-details.json" with { type: "json" };

const gallery = import.meta.dirname;
const output = join(gallery, "out");
const origin = "https://gallery.test";

export function targets(sites, changes) {
  const result = [];
  for (const { href, source, cover } of sites) {
    if (!cover || !/^\/gallery\/(?:[\w-]+\/)*[\w-]+\.(?:webp|jpg)$/.test(cover)) continue;
    const slug = href.split("/")[2];
    const entry = source ?? href + "index.html";
    const path = decodeURIComponent(entry).replace(/\/index\.html$/, "/");
    const folder = slug === "between-worlds" ? "in-motion" : path.split("/")[2];
    const inputs = [
      "sites/" + folder + "/",
      "apps/gallery" + path,
      "apps/gallery/app/sites/" + slug + "/",
    ];
    const matches = (file) =>
      inputs.some((dir) => dir.endsWith("/") ? file.startsWith(dir) : file === dir);
    if (changes && !changes.some(matches)) continue;
    result.push({ slug, entry, cover });
  }
  return result;
}

function changedFiles(base) {
  if (!/^[a-f0-9]{40}$/.test(base)) throw new Error("Invalid push base");
  if (/^0+$/.test(base)) return;
  return execFileSync("git", ["diff", "--name-only", "--no-renames", "-z", base, "HEAD", "--"], {
    cwd: resolve(gallery, "../.."),
    encoding: "utf8",
  }).split("\0").filter(Boolean);
}

async function capture(browser, { entry, slug, cover }, sharp) {
  const page = await browser.newPage({
    viewport: { width: 1152, height: 768 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
    locale: "en-US",
    timezoneId: "UTC",
  });
  try {
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Serve only local files from the export. No port or external requests.
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const path = resolve(output, "." + decodeURIComponent(url.pathname));
      if (!path.startsWith(output + sep)) return route.abort();
      try {
        await route.fulfill({ path });
      } catch {
        errors.push(url.pathname);
        await route.abort();
      }
    });
    await page.goto(origin + entry, { waitUntil: "networkidle" });
    await page.locator("#root[inert], #opening").first().waitFor({ state: "hidden" });
    if (slug === "badass") {
      await page.locator("article.hisoka .face canvas").waitFor();
      await page.locator("article.hisoka-heart .face canvas").waitFor();
    }
    if (slug === "between-worlds") await page.locator("#pigment").waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
      const visible = Array.from(document.images).filter((img) => {
        const rect = img.getBoundingClientRect();
        return img.currentSrc && rect.width && rect.height && rect.bottom > 0 && rect.top < innerHeight;
      });
      await Promise.all(visible.map((img) => img.decode()));
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    const shot = await page.screenshot({
      animations: "disabled",
      style: ".site-switcher { display: none !important }",
    });
    if (errors.length) throw new Error(errors.join(", "));
    const image = sharp(shot);
    const { channels } = await image.stats();
    if (channels.slice(0, 3).every(({ stdev }) => stdev < 5))
      throw new Error("Nearly blank screenshot");
    return cover.endsWith(".jpg")
      ? image.jpeg({ quality: 90 }).toBuffer()
      : image.webp({ quality: 88 }).toBuffer();
  } finally {
    await page.close();
  }
}

async function main(args) {
  const sites = collection(htmlProjects(join(output, "works")), details);
  if (args[0] === "--changed") {
    console.log(targets(sites, changedFiles(args[1])).map(({ slug }) => slug).join(" "));
    return;
  }
  const selected = targets(sites).filter(({ slug }) => args.includes(slug) || args.includes("--all"));
  if (!selected.length) throw new Error("Specify a gallery slug or --all");
  const { chromium } = await import("@playwright/test");
  const { default: sharp } = await import("sharp");
  const browser = await chromium.launch();
  try {
    for (const site of selected) {
      const { slug, cover } = site;
      const file = join(gallery, ".captures", slug, cover);
      await rm(file, { force: true });
      const bytes = await capture(browser, site, sharp);
      const original = await readFile(join(gallery, "public", cover));
      if (original.equals(bytes)) {
        console.log("Unchanged", slug);
        continue;
      }
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, bytes);
      console.log("Captured", slug, bytes.length);
    }
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await main(process.argv.slice(2));
