import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { htmlProjects } from "../apps/in-motion/app/(in-motion)/works.ts";

test("discover standalone HTML and folder entries without listing assets", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gallery-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.deepEqual(htmlProjects(dir), []);

  mkdirSync(join(dir, "assets"));
  mkdirSync(join(dir, "work 2"));
  for (const name of [
    ".draft.html", "cover.jpg", "assets/notes.html", "work 2/index.html",
    "work 2/style.css", "work 2/about.html", "work 10 #星空.html",
  ]) {
    writeFileSync(join(dir, name), "");
  }

  assert.deepEqual(htmlProjects(dir), [
    ["work 2", "HTML", "/works/work%202/index.html"],
    ["work 10 #星空", "HTML", "/works/work%2010%20%23%E6%98%9F%E7%A9%BA.html"],
  ]);
});
