import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { targets } from "../apps/gallery/capture.mjs";
import { collection } from "../apps/gallery/app/catalog.ts";
import details from "../apps/gallery/app/work-details.json" with { type: "json" };

const sites = collection(Object.keys(details).map((path) => ["", "", path]), details);
const selected = (...files) => targets(sites, files).map(({ slug }) => slug);

test("select only live works touched by a push, never generated covers", () => {
  assert.deepEqual(selected("sites/prism/src/main.tsx", "sites/prism/public/hisoka.webp"), ["badass"]);
  assert.deepEqual(selected("sites/crema/src/app.tsx", "sites/in-motion/src/home.tsx"), ["between-worlds", "tavola"]);
  assert.deepEqual(selected("apps/gallery/app/sites/between-worlds/page.tsx"), ["between-worlds"]);
  assert.deepEqual(selected("apps/gallery/works/noma/photo.webp"), ["noma"]);
  assert.deepEqual(selected("apps/gallery/public/gallery/prism.webp", "sites/prism-2/index.html"), []);
  assert.deepEqual(selected("README.md", "tests/browser/sites/prism.spec.ts"), []);
  assert.equal(targets(sites).length, sites.length);
});

test("publish to a local remote without replacing newer work or making empty commits", (t) => {
  const root = mkdtempSync(join(tmpdir(), "cover-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, "repo");
  const remote = join(root, "origin.git");
  const captures = join(root, "captures");
  const script = fileURLToPath(new URL("../scripts/publish-covers.sh", import.meta.url));
  const run = (cwd, cmd, ...args) =>
    execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  const git = (...args) => run(repo, "git", ...args);
  const publish = () => run(repo, "bash", script, captures);
  function write(file, value) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, value);
  }

  run(root, "git", "init", "--bare", "-b", "main", remote);
  run(root, "git", "init", "-b", "main", repo);
  git("config", "user.name", "Tests");
  git("config", "user.email", "tests@example.invalid");
  git("remote", "add", "origin", remote);
  const prism = "apps/gallery/public/gallery/prism.webp";
  const tavola = "apps/gallery/public/gallery/samples/crema.webp";
  write(join(repo, prism), "old");
  write(join(repo, tavola), "old");
  git("add", ".");
  git("commit", "-m", "Gallery");
  const capturedAt = git("rev-parse", "HEAD");
  write(join(captures, "badass/gallery/prism.webp"), "new");
  write(join(captures, "tavola/gallery/samples/crema.webp"), "stale");

  write(join(repo, "sites/crema/index.html"), "newer site");
  git("add", ".");
  git("commit", "-m", "Another push during capture");
  git("push", "origin", "main");
  git("switch", "--detach", capturedAt);
  publish();
  assert.equal(run(remote, "git", "show", "main:" + prism), "new");
  assert.equal(run(remote, "git", "show", "main:" + tavola), "old");
  const published = run(remote, "git", "rev-parse", "main");
  git("switch", "--detach", capturedAt);
  publish();
  assert.equal(run(remote, "git", "rev-parse", "main"), published);

  // Lose one race: a push that changes Tavola lands after the script fetched main.
  write(join(captures, "badass/gallery/prism.webp"), "newest");
  git("switch", "--detach", published);
  write(join(repo, "sites/crema/index.html"), "newest site");
  git("add", ".");
  git("commit", "-m", "Push during publication");
  git("push", "origin", "HEAD:refs/heads/other");
  const hook = join(repo, ".git/hooks/pre-push");
  write(hook, `#!/bin/sh\nrm "$0"\ngit --git-dir='${remote}' update-ref refs/heads/main refs/heads/other\n`);
  chmodSync(hook, 0o755);
  git("switch", "--detach", published);
  publish();
  assert.equal(run(remote, "git", "show", "main:" + prism), "newest");
  assert.equal(run(remote, "git", "show", "main:" + tavola), "old");
  assert.equal(run(remote, "git", "show", "main:sites/crema/index.html"), "newest site");
  const retried = run(remote, "git", "rev-parse", "main");

  // Artifacts cannot introduce a new file outside the tracked cover set.
  write(join(captures, "badass/gallery/unknown.webp"), "unexpected");
  assert.throws(publish, /did not match any file/);
  assert.equal(run(remote, "git", "rev-parse", "main"), retried);
});
