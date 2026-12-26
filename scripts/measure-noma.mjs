// Run against static Gallery exports, not the dev server.
// node scripts/measure-noma.mjs http://127.0.0.1:43921 http://127.0.0.1:43922 > runs.json
import { chromium } from "@playwright/test";

const [before, after] = process.argv.slice(2);
if (!before)
  throw new Error("Supply a Gallery URL and optionally a second URL");
const profiles = {
  mobile: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
  },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const network = {
  offline: false,
  latency: 100,
  downloadThroughput: 500_000,
  uploadThroughput: 125_000,
};
const smooth = process.env.SHOP === "click";
const rounds = Number(process.env.RUNS ?? 5);
const browser = await chromium.launch();
const runs = [];

async function measure(url, profile) {
  const page = await browser.newPage(profiles[profile]);
  const session = await page.context().newCDPSession(page);
  await session.send("Network.enable");
  await session.send("Network.emulateNetworkConditions", network);
  await page.addInitScript(() => {
    if (window !== window.top) return;
    // Start the clock at Gallery navigation. Only count the first painted
    // frame after both loaders are gone and the actual hero is available.
    function sample() {
      const frame = document.querySelector("iframe[title=Noma]");
      const doc = frame?.contentDocument;
      const photo = doc?.querySelector(".photograph img");
      if (
        !frame?.inert &&
        photo?.naturalWidth &&
        !doc.getElementById("opening") &&
        !document.querySelector('[role="status"]')
      ) {
        requestAnimationFrame(() => performance.mark("showroom"));
      } else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await page.goto(new URL("/sites/noma/", url).href, { waitUntil: "commit" });
  await page.waitForFunction(
    () => performance.getEntriesByName("showroom").length,
  );
  await page.waitForLoadState("networkidle");
  const work = page.frameLocator('iframe[title="Noma"]');
  const { initial, gridReadyMs, scrollMs } = await work
    .locator("#shop")
    .evaluate(async (section, smooth) => {
      const initial = performance.now();
      // Compare an abrupt jump with regular anchor navigation.
      if (smooth) document.querySelector("a.cta").click();
      else section.scrollIntoView({ behavior: "instant" });
      while (section.querySelectorAll(".pieces img").length < 4) {
        if (performance.now() - initial > 10000)
          throw new Error("Missing product images");
        await new Promise(requestAnimationFrame);
      }
      const images = section.querySelectorAll(".pieces img");
      await Promise.all(Array.from(images, (img) => img.decode()));
      const gridReadyMs = Math.round(performance.now() - initial);
      if (!smooth) return { initial, gridReadyMs };
      while (section.getBoundingClientRect().top > 1) {
        if (performance.now() - initial > 10000)
          throw new Error("Scroll did not complete");
        await new Promise(requestAnimationFrame);
      }
      return {
        initial,
        gridReadyMs,
        scrollMs: Math.round(performance.now() - initial),
      };
    }, smooth);
  await work
    .locator("#about")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await work.locator("#about .texture").waitFor({ state: "attached" });
  await work
    .locator("#about img")
    .evaluateAll((images) => Promise.all(images.map((el) => el.decode())));
  const result = await page.evaluate((initial) => {
    const child = document.querySelector("iframe").contentWindow;
    const offset = child.performance.timeOrigin - performance.timeOrigin;
    const images = [window, child].flatMap((win) =>
      win.performance
        .getEntriesByType("resource")
        .filter(
          (entry) =>
            /\/works\/noma\/.*\.(avif|webp)$/.test(entry.name) &&
            entry.encodedBodySize,
        )
        .map((entry) => ({
          file: new URL(entry.name).pathname.split("/").pop(),
          bytes: entry.encodedBodySize,
          startMs: Math.round(entry.startTime + (win === child ? offset : 0)),
          endMs: Math.round(entry.responseEnd + (win === child ? offset : 0)),
          initial: win === window || entry.startTime < initial,
        })),
    );
    const sum = (entries) => entries.reduce((total, e) => total + e.bytes, 0);
    return {
      showroomMs: Math.round(
        performance.getEntriesByName("showroom")[0].startTime,
      ),
      initialBytes: sum(images.filter((e) => e.initial)),
      totalImageBytes: sum(images),
      images,
    };
  }, initial);
  await page.close();
  return { ...result, gridReadyMs, scrollMs };
}
try {
  for (let i = 0; i < rounds; i++) {
    for (const profile of Object.keys(profiles)) {
      const builds = after
        ? [
            ["before", before],
            ["after", after],
          ]
        : [["before", before]];
      for (const [version, url] of i % 2 ? builds.reverse() : builds) {
        const run = await measure(url, profile);
        runs.push({ version, profile, round: i + 1, ...run });
        console.error(
          profile,
          version,
          i + 1,
          run.showroomMs,
          run.initialBytes,
          run.totalImageBytes,
        );
      }
    }
  }
  console.log(
    JSON.stringify(
      { chromium: browser.version(), profiles, network, smooth, runs },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
