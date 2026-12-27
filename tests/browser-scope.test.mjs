import assert from "node:assert/strict";
import test from "node:test";
import { browserSpecs, pullRequestSpecs } from "../scripts/browser-scope.ts";

test("a site PR runs the matching specs once and keeps the gallery smoke checks", () => {
  assert.deepEqual(
    browserSpecs([
      "sites/crema/src/app.tsx",
      "sites/crema/public/cover.webp",
      "tests/browser/sites/kado.spec.ts",
      "README.md",
    ]),
    ["**/loading.spec.ts", "**/sites/crema.spec.ts", "**/sites/kado.spec.ts"],
  );
});

test("works with gallery integration also exercise navigation and fonts", () => {
  for (const slug of ["in-motion", "phase-shift", "forma"]) {
    const specs = browserSpecs([`sites/${slug}/src/index.ts`]);
    assert.ok(specs.includes("**/gallery.spec.ts"));
    assert.ok(specs.includes("**/fonts.spec.ts"));
    assert.ok(specs.includes(`**/sites/${slug}.spec.ts`));
  }
});

test("scheduled runs, shared changes and unknown sites retain full browser coverage", () => {
  assert.equal(pullRequestSpecs(), undefined);
  assert.equal(pullRequestSpecs(""), undefined);
  assert.equal(browserSpecs([]), undefined);
  for (const path of [
    "apps/gallery/app/work-details.json",
    "pnpm-lock.yaml",
    "playwright.config.ts",
    ".github/workflows/ci.yml",
    "tests/browser/open-site.ts",
    "tests/browser/sites/removed.spec.ts",
    "sites/new-site/index.html",
  ]) {
    assert.equal(
      browserSpecs(["sites/crema/src/app.tsx", path]),
      undefined,
      path,
    );
  }
});
