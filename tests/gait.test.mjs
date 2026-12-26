import assert from "node:assert/strict";
import test from "node:test";
import { pasture } from "../sites/little-planet/src/gait.ts";

test("the sheep keep planted hooves fixed through walks, stops and turns", () => {
  for (const sheep of [0, 1]) {
    let previous = pasture(sheep, 0);
    let distance = 0;
    // Sample both directions, including the last fraction of every step.
    for (let frame = 1; frame <= 30 * 120; frame++) {
      const current = pasture(sheep, frame / 120);
      let planted = 0;
      for (let leg = 0; leg < 4; leg++) {
        const a = previous.hoof(leg);
        const b = current.hoof(leg);
        if (a.lift > 1e-9 || b.lift > 1e-9) continue;
        planted++;
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-9, "hoof slid");
      }
      const move = Math.hypot(current.x - previous.x, current.y - previous.y);
      if (planted === 4) assert.ok(move < 1e-9, "body drifted after landing");
      distance += move;
      previous = current;
    }
    assert.ok(distance >= 327, "expected a full return journey");
  }
});
