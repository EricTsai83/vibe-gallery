// Run against the matching static export, with the Lighthouse CLI on PATH.
// Each CLI invocation starts a fresh Chrome profile. Run sequentially to keep
// foreground animation and CPU work from competing with another measurement.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { collection } from "../apps/gallery/app/catalog.ts";
import { htmlProjects } from "../apps/gallery/app/works.ts";
import details from "../apps/gallery/app/work-details.json" with { type: "json" };

const [base, ...filter] = process.argv.slice(2);
const rounds = Number(process.env.RUNS ?? 3);
if (!base || !Number.isSafeInteger(rounds) || rounds < 1 || rounds % 2 === 0)
  throw new Error("Supply the gallery URL and use an odd, positive RUNS count.");

const works = fileURLToPath(
  new URL("../apps/gallery/out/works/", import.meta.url),
);
const sites = collection(htmlProjects(works), details);
const routes = [{ href: "/" }, { href: "/compare/" }, ...sites];
// Lighthouse may report the outer menu as the largest paint. Audit the
// iframe documents directly to capture the actual work as a top-level page.
for (const { source } of sites) {
  if (source && (process.env.WORKS === "1" || filter.includes(source)))
    routes.push({ href: source });
}
for (const path of filter) {
  if (!routes.some(({ href }) => href === path))
    throw new Error(`Unknown gallery route: ${path}`);
}

function measure({ href, source }) {
  const url = new URL(href, base);
  const run = spawnSync(
    "lighthouse",
    [
      url.href,
      "--only-categories=performance",
      "--chrome-flags=--headless",
      "--quiet",
      "--output=json",
      "--output-path=stdout",
    ],
    { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, timeout: 120_000 },
  );
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(`${href} audit failed: ${run.stderr}`);
  const report = JSON.parse(run.stdout);
  const { audits, categories, runtimeError } = report;
  const score = categories.performance.score;
  if (runtimeError || !Number.isFinite(score))
    throw new Error(`${href}: ${runtimeError?.message ?? "No score"}`);

  // Verify the fetched document. A work may update its query string after
  // loading (Badass records the selected scene via history.replaceState).
  const documents = audits["network-requests"].details.items.filter(
    (item) => item.resourceType === "Document" && item.statusCode === 200,
  );
  if (
    report.mainDocumentUrl !== url.href ||
    !documents.some((item) => item.url === url.href) ||
    (source && !documents.some((item) => item.url === new URL(source, base).href)) ||
    (href === "/compare/" && documents.length < 2)
  )
    throw new Error(`${href}: expected page or preview document missing`);

  return {
    lighthouse: report.lighthouseVersion,
    score: Math.round(score * 100),
    lcpMs: Math.round(audits["largest-contentful-paint"].numericValue),
    blockingMs: Math.round(audits["total-blocking-time"].numericValue),
    cls: audits["cumulative-layout-shift"].numericValue,
    bytes: audits["total-byte-weight"].numericValue,
  };
}

for (const route of routes) {
  if (filter.length && !filter.includes(route.href)) continue;
  const runs = Array.from({ length: rounds }, () => measure(route));
  const scores = runs.map((run) => run.score).sort((a, b) => a - b);
  const median = scores[Math.floor(rounds / 2)];
  console.log(JSON.stringify({ path: route.href, median, runs }));
  if (median < 95) process.exitCode = 1;
}
