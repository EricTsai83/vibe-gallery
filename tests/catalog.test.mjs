import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import {
  collection,
  matches,
  samples,
  siteId,
} from "../apps/in-motion/app/catalog.ts";

test("samples are isolated from live sites and have local preview images", () => {
  const sites = collection([["Forma", "HTML", "/works/Forma.html"]]);
  assert.deepEqual(sites.slice(0, 2).map(siteId), [
    "/sites/in-motion/",
    "/sites/phase-shift/",
  ]);
  assert.equal(sites[2].source, "/works/Forma.html");
  assert.ok(samples.every((site) => !site.href));
  const all = [...sites, ...samples];
  assert.equal(new Set(all.map(siteId)).size, all.length);
  for (const { cover } of all) {
    if (cover)
      assert.ok(
        existsSync(
          new URL("../apps/in-motion/public" + cover, import.meta.url),
        ),
        cover,
      );
  }
});

test("combine words across title, category and tags, including Chinese", () => {
  const [site] = collection([]);
  assert.ok(matches(site, "  PORTFOLIO   motion  動畫 "));
  assert.ok(matches(site, "  "));
  assert.equal(matches(site, "Eric commerce"), false);
  assert.equal(samples.filter((s) => matches(s, "電商")).length, 2);
});
test("HTML cards can supply a category, cover and search terms by URL", () => {
  const path = "/works/Star%20Map.html";
  const [, , site] = collection([["Star Map", "HTML", path]], {
    [path]: {
      slug: "star-map",
      category: "Experimental",
      cover: "/stars.webp",
      keywords: "星空",
    },
  });
  assert.equal(siteId(site), "/sites/star-map/");
  assert.equal(site.source, path);
  assert.equal(site.cover, "/stars.webp");
  assert.ok(matches(site, "experimental 星空"));
});

test("standalone files and bundles get stable, distinct internal routes", () => {
  const name = "作品 1 #";
  const file = [name, "HTML", "/works/" + encodeURIComponent(name) + ".html"];
  const bundle = [
    name,
    "HTML",
    "/works/" + encodeURIComponent(name) + "/index.html",
  ];
  const a = collection([file, bundle]).slice(2);
  const b = collection([bundle, file]).slice(2);
  assert.deepEqual(a, b.reverse());
  assert.notEqual(a[0].href, a[1].href);
  for (const site of a) assert.match(site.href, /^\/sites\/[\w-]+\/$/);
  for (const slug of ["in-motion", "../", ""]) {
    assert.throws(
      () => collection([file], { [file[2]]: { slug } }),
      /Invalid or duplicate/,
    );
  }
});

test("catalogue captions, notes and IDs can be found independently of display order", () => {
  const curated = collection([]);
  const items = [...curated, ...samples];
  assert.equal(new Set(items.map((item) => item.accession)).size, items.length);
  assert.ok(
    samples.every((item) => item.accession.startsWith("S-") && item.caption),
  );
  assert.ok(
    curated.every((item) => item.accession.startsWith("VG-") && item.reading),
  );
  assert.ok(matches(curated[0], "VG-001 moonlight"));
  assert.ok(matches(curated[0], "VG-001 小舟"));
  assert.ok(matches(curated[1], "vg-002 depth"));
});
