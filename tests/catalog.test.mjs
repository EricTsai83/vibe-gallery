import assert from "node:assert/strict";
import test from "node:test";
import details from "../apps/gallery/app/work-details.json" with { type: "json" };
import { existsSync } from "node:fs";
import { collection, matches, siteId } from "../apps/gallery/app/catalog.ts";

const live = () =>
  collection(
    Object.entries(details).map(([path, site]) => [site.slug, "HTML", path]),
    details,
  );

test("all eleven works have live routes and local covers", () => {
  const sites = live();
  assert.deepEqual(sites.map(siteId), [
    "/sites/between-worlds/",
    "/sites/badass/",
    "/sites/mae-lee/",
    "/sites/forma/",
    "/sites/kado/",
    "/sites/little-planet/",
    "/sites/noma/",
    "/sites/phase-shift/",
    "/sites/poppiq/",
    "/sites/tavola/",
    "/sites/yuki-mori/",
  ]);
  assert.equal(sites[3].source, "/works/forma/index.html");
  assert.equal(sites.length, 11);
  assert.ok(sites.every((site) => site.href && site.cover));
  assert.equal(new Set(sites.map(siteId)).size, sites.length);
  for (const { name, href, cover } of sites) {
    assert.equal(href, `/sites/${name.toLowerCase().replaceAll(" ", "-")}/`);
    if (cover)
      assert.ok(
        existsSync(new URL("../apps/gallery/public" + cover, import.meta.url)),
        cover,
      );
  }
});

test("combine words across title, category and tags, including Chinese", () => {
  const [site] = collection([]);
  assert.ok(matches(site, "  ANIMATION   motion  白鹿 "));
  assert.ok(matches(site, "  "));
  assert.equal(matches(site, "Eric Tsai"), false);
  assert.equal(live().filter((s) => matches(s, "電商")).length, 2);
});
test("HTML cards can supply a category, cover and search terms by URL", () => {
  const path = "/works/Star%20Map.html";
  const [, site] = collection([["Star Map", "HTML", path]], {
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
  const a = collection([file, bundle]).slice(1);
  const b = collection([bundle, file]).slice(1);
  assert.deepEqual(a, b.reverse());
  assert.notEqual(a[0].href, a[1].href);
  for (const site of a) assert.match(site.href, /^\/sites\/[\w-]+\/$/);
  for (const slug of ["between-worlds", "../", ""]) {
    assert.throws(
      () => collection([file], { [file[2]]: { slug } }),
      /Invalid or duplicate/,
    );
  }
});

test("catalogue captions, notes and IDs can be found independently of display order", () => {
  const curated = live();
  assert.equal(
    new Set(curated.map((item) => item.accession)).size,
    curated.length,
  );
  assert.ok(curated.some((item) => matches(item, "S-001 Noma")));
  assert.ok(curated.some((item) => matches(item, "VG-011 Tavola")));
  assert.ok(curated.some((item) => matches(item, "VG-013 badass")));
  assert.ok(
    curated.every((item) => item.accession.startsWith("VG-") && item.reading),
  );
  assert.ok(curated.some((item) => matches(item, "VG-001 moonlight")));
  assert.ok(curated.some((item) => matches(item, "VG-001 小舟")));
  assert.ok(curated.some((item) => matches(item, "vg-002 depth")));
});

test("search includes runtime, test tools and the original work name", () => {
  const find = (query) =>
    live()
      .filter((site) => matches(site, query))
      .map(siteId);
  assert.deepEqual(find("react in motion"), ["/sites/between-worlds/"]);
  assert.deepEqual(find("vite canvas vitest 粒子"), ["/sites/phase-shift/"]);
  assert.deepEqual(find("webgl 雕塑"), ["/sites/forma/"]);
  assert.deepEqual(find("react vite typescript tailwind"), live().map(siteId));
  assert.deepEqual(find("vgpu 卡片設計"), ["/sites/badass/"]);
  assert.deepEqual(find("vgpu 佛利沙"), ["/sites/badass/"]);
  assert.deepEqual(find("vanilla"), []);
  assert.equal(find("playwright").length, live().length);
});
