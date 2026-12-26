import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "gallery-stage-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, "apps/gallery");
  const path = (file) => join(cwd, file);
  function write(file, content) {
    const dest = path(file);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, content);
  }
  write(
    "package.json",
    JSON.stringify({
      dependencies: { "@static/demo": "workspace:*" },
    }),
  );
  write("node_modules/@static/demo/package.json", "{}");
  write("works/a.html", "manual");
  write("../../sites/in-motion/public/scene.webp", "artwork");
  copyFileSync(
    new URL("../apps/gallery/stage-works.mjs", import.meta.url),
    path("stage-works.mjs"),
  );
  const stage = () =>
    spawnSync(process.execPath, ["stage-works.mjs"], {
      cwd,
      encoding: "utf8",
    });
  return { path, write, stage };
}

test("staging combines HTML and static builds and removes stale files", (t) => {
  const { path, write, stage } = fixture(t);
  write("node_modules/@static/demo/dist/index.html", "built");
  write("node_modules/@static/demo/dist/assets/app.js", "script");
  write("works/removed.html", "old");
  write("works/.gitkeep", "");
  write("node_modules/@static/demo/dist/.env", "private");
  assert.equal(stage().status, 0);
  assert.equal(existsSync(path("public/works/removed.html")), true);
  assert.equal(existsSync(path("public/works/.gitkeep")), false);
  assert.equal(existsSync(path("public/works/demo/.env")), false);
  rmSync(path("works/removed.html"));
  const result = stage();
  assert.equal(result.status, 0, result.stderr);
  const read = (file) => readFileSync(path("public/" + file), "utf8");
  assert.equal(read("works/a.html"), "manual");
  assert.equal(read("works/demo/index.html"), "built");
  assert.equal(read("works/demo/assets/app.js"), "script");
  assert.equal(read("in-motion/scene.webp"), "artwork");
  assert.equal(existsSync(path("public/works/removed.html")), false);
});

test("missing builds and duplicate paths fail before replacing staged works", (t) => {
  const { path, write, stage } = fixture(t);
  write("public/works/previous.html", "previous");
  const missing = stage();
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Missing dist\/index.html for @static\/demo/);
  write("node_modules/@static/demo/dist/index.html", "built");
  write("works/demo/index.html", "manual");
  const duplicate = stage();
  assert.notEqual(duplicate.status, 0);
  assert.match(duplicate.stderr, /Duplicate static work at \/works\/demo/);
  assert.equal(
    readFileSync(path("public/works/previous.html"), "utf8"),
    "previous",
  );
});

for (const [file, initial] of [
  ["public/works/untracked.html", true],
  ["public/works/demo/added.html", false],
  ["public/in-motion/scene.webp", false],
]) {
  test(`staging protects manual changes to ${file}`, (t) => {
    const { path, write, stage } = fixture(t);
    write("node_modules/@static/demo/dist/index.html", "built");
    if (!initial) assert.equal(stage().status, 0);
    write(file, "user content");
    write("works/a.html", "new version");
    write("../../sites/in-motion/public/other.webp", "new asset");
    const result = stage();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Refusing to replace/);
    assert.equal(readFileSync(path(file), "utf8"), "user content");
    assert.equal(existsSync(path("public/in-motion/other.webp")), false);
    if (!initial)
      assert.equal(readFileSync(path("public/works/a.html"), "utf8"), "manual");
  });
}

test("independent bundles keep their own relative assets across rebuilds", (t) => {
  const { path, write, stage } = fixture(t);
  write(
    "package.json",
    JSON.stringify({
      dependencies: {
        "@static/demo": "workspace:*",
        "@static/other": "workspace:*",
      },
    }),
  );
  for (const name of ["demo", "other"]) {
    write(`node_modules/@static/${name}/package.json`, "{}");
    write(
      `node_modules/@static/${name}/dist/index.html`,
      '<script src="./assets/app.js"></script>',
    );
    write(`node_modules/@static/${name}/dist/assets/app.js`, name);
  }
  assert.equal(stage().status, 0);
  write("node_modules/@static/demo/dist/assets/app.js", "changed");
  assert.equal(stage().status, 0);
  assert.equal(
    readFileSync(path("public/works/demo/assets/app.js"), "utf8"),
    "changed",
  );
  assert.equal(
    readFileSync(path("public/works/other/assets/app.js"), "utf8"),
    "other",
  );
});
