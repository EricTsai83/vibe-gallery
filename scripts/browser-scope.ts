import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

// Undefined leaves Playwright's default discovery intact. Only narrow the run
// when every changed file belongs to a site with a corresponding browser spec.
export function browserSpecs(files: string[]) {
  const sites = new Set<string>();
  for (const file of files) {
    if (file === "README.md" || file === "ARTWORK.md") continue;
    const slug =
      /^sites\/([a-z0-9-]+)\//.exec(file)?.[1] ??
      /^tests\/browser\/sites\/([a-z0-9-]+)\.spec\.ts$/.exec(file)?.[1];
    if (
      !slug ||
      !existsSync(`sites/${slug}/package.json`) ||
      !existsSync(`tests/browser/sites/${slug}.spec.ts`)
    )
      return;
    sites.add(slug);
  }
  if (!sites.size) return;

  const specs = ["**/loading.spec.ts"];
  // These three works also have controls and font checks in the gallery suites.
  if (["in-motion", "phase-shift", "forma"].some((site) => sites.has(site))) {
    specs.push("**/gallery.spec.ts", "**/fonts.spec.ts");
  }
  for (const site of sites) specs.push(`**/sites/${site}.spec.ts`);
  return specs;
}

export function pullRequestSpecs(base?: string) {
  if (!base) return;
  if (!/^[0-9a-f]{40}$/.test(base)) throw new Error("Invalid PR base SHA");
  // Compare the tested merge with its base. Include both paths of renamed files.
  const changed = execFileSync(
    "git",
    ["diff", "--no-renames", "--name-only", "-z", base, "HEAD", "--"],
    { encoding: "utf8" },
  );
  const specs = browserSpecs(changed.split("\0").filter(Boolean));
  console.log("Browser coverage", specs?.join(", ") ?? "all tests");
  return specs;
}
