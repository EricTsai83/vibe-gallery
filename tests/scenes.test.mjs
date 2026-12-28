import assert from "node:assert/strict";
import test from "node:test";
import { sceneLink } from "../sites/in-motion/src/scene-link.ts";

test("pinning and releasing a world preserves unrelated URL state", () => {
  const original = "https://example.org/sites/between-worlds/?ref=gallery#top";
  const pinned = sceneLink(sceneLink(original, "ink"), "fantasy");
  assert.equal(new URL(pinned).search, "?ref=gallery&scene=fantasy");
  assert.equal(sceneLink(pinned), original);
});
