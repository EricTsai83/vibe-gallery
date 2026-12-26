import assert from "node:assert/strict";
import test from "node:test";
import {
  beginRound,
  names,
  routes,
  visit,
} from "../sites/little-planet/src/trails.ts";

const clear = { night: false, rain: false };

test("every route covers the island and protects completed pairs", () => {
  for (const route of routes) {
    assert.equal(route.length, 8);
    let game = { ...beginRound("play"), route };
    for (const [i, { place, sky }] of route.entries()) {
      const correct = { ...clear, ...sky };
      const wrong = names.find((name) => name !== place);
      const miss = visit(game, wrong, correct);
      assert.deepEqual(miss.found, game.found.slice(0, i - (i % 2)));
      for (const key of Object.keys(sky)) {
        const retry = visit(game, place, { ...correct, [key]: !sky[key] });
        assert.deepEqual(retry.found, game.found);
      }
      game = visit(game, place, correct);
      assert.equal(game.found.length, i + 1);
    }
    assert.deepEqual(new Set(game.found), new Set(names));
    assert.equal(visit(game, "Oak", clear), game);
    const replay = beginRound("play", beginRound("home", game));
    assert.notEqual(replay.route[0].place, route[0].place);
    assert.equal(replay.found.length, 0);
  }
});

test("exploration counts each place once regardless of weather", () => {
  let game = beginRound("explore");
  for (const place of names) {
    game = visit(game, place, clear);
    game = visit(game, place, { night: true, rain: true });
  }
  assert.deepEqual(game.found, names);
});
