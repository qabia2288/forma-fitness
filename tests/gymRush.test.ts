import test from "node:test";
import assert from "node:assert/strict";
import { advanceRush, cargoValue, createRush, DEPOT, emptyInput, hazardsAt, MAX_CARGO, ROUND_SECONDS } from "../src/game/gymRush.ts";
import { applyRushResult, applyRushStyle, initialRushProfile, parseRushProfile } from "../src/game/rushProfile.ts";
import { codeLoader } from "./loadCode.ts";

test("Gym Rush: collecting requires delivery and the depot cannot farm points", () => {
  const game = createRush(42);
  const go = (x: number, y: number) => {
    for (let i = 0; i < 300 && Math.hypot(game.player.x - x, game.player.y - y) > 1; i++)
      advanceRush(game, { target: { x, y }, direction: { x: 0, y: 0 } }, 1 / 60);
  };
  go(180, 285);
  assert.equal(game.cargo, 1);
  assert.equal(game.score, 0);
  assert.equal(game.plates.length, 7);
  go(180, 380);
  assert.equal(game.cargo, 0);
  assert.equal(game.delivered, 1);
  assert.equal(game.score, 10);
  for (let i = 0; i < 120; i++) advanceRush(game, emptyInput(), 1 / 60);
  assert.equal(game.score, 10);
});

test("Gym Rush: capacity, speed penalty and full-load reward", () => {
  const game = createRush(2);
  game.plates = Array.from({ length: 7 }, (_, id) => ({ id, ...game.player }));
  advanceRush(game, emptyInput(), 0.1);
  assert.equal(game.cargo, MAX_CARGO);
  assert.equal(cargoValue(5), 150);
  const light = createRush(2), heavy = createRush(2);
  heavy.cargo = 5;
  const right = { direction: { x: 1, y: 0 }, target: null };
  advanceRush(light, right, 0.25); advanceRush(heavy, right, 0.25);
  assert.ok(light.player.x > heavy.player.x);
  game.player = { x: DEPOT.x + 40, y: DEPOT.y + 20 };
  advanceRush(game, emptyInput(), 0.01);
  assert.equal(game.score, 150);
});

test("Gym Rush: benches block movement even on slow frames", () => {
  const game = createRush(3);
  game.player = { x: 97, y: 85 };
  for (let i = 0; i < 10; i++) advanceRush(game, { direction: { x: 0, y: 1 }, target: null }, 0.25);
  assert.ok(game.player.y <= 112.01);
});

test("Gym Rush: a collision drops part of cargo and grants recovery time", () => {
  const game = createRush(3);
  game.player = { x: hazardsAt(0)[0].x, y: 98 };
  game.cargo = 5; game.chain = 3;
  advanceRush(game, emptyInput(), 0.01);
  assert.equal(game.cargo, 2);
  assert.equal(game.chain, 0);
  assert.equal(game.hits, 1);
  game.player = { x: hazardsAt(game.elapsed)[0].x, y: 98 };
  advanceRush(game, emptyInput(), 0.1);
  assert.equal(game.hits, 1);
  assert.equal(game.cargo, 2);
});

test("Gym Rush: difficulty grows and the finished round cannot change", () => {
  assert.equal(hazardsAt(0).length, 1);
  assert.equal(hazardsAt(20).length, 2);
  assert.equal(hazardsAt(40).length, 3);
  const game = createRush(1);
  for (let i = 0; i < 240; i++) advanceRush(game, emptyInput(), 0.25);
  assert.equal(game.elapsed, ROUND_SECONDS);
  assert.equal(game.finished, true);
  const result = JSON.stringify(game);
  advanceRush(game, { direction: { x: 1, y: 1 }, target: null }, 0.25);
  assert.equal(JSON.stringify(game), result);
  const delayedFrame = createRush(3);
  advanceRush(delayedFrame, emptyInput(), 1.2);
  assert.ok(Math.abs(delayedFrame.elapsed - 1.2) < 0.001);
});

test("Gym Rush: profile validation, unlocks and retry are safe", () => {
  assert.deepEqual(parseRushProfile("broken"), initialRushProfile());
  assert.equal(parseRushProfile('{"style":"ember","delivered":3}').style, "lime");
  const result = { id: "round1", score: 200, delivered: 15 };
  const saved = applyRushResult(initialRushProfile(), result);
  assert.equal(applyRushResult(saved, result).rounds, 1);
  assert.equal(applyRushStyle(saved, "ice").style, "ice");
  assert.throws(() => applyRushStyle(saved, "ember"));
  assert.throws(() => applyRushResult(saved, { ...result, score: NaN }));
});

test("Gym Rush: native results and cosmetics survive reload without mixing old scores", async () => {
  const load = codeLoader();
  const legacy = await load<typeof import("../src/data/gameRepository")>("../src/data/gameRepository.ts");
  const repo = await load<typeof import("../src/data/rushRepository")>("../src/data/rushRepository.ts");
  await legacy.saveMiniGameBest(9999);
  assert.equal((await repo.loadRushProfile()).best, 0);
  const first = { id: "native-round1", score: 150, delivered: 15 };
  await repo.saveRushResult(first); await repo.saveRushResult(first);
  assert.equal((await repo.loadRushProfile()).rounds, 1);
  await repo.saveRushStyle("ice");
  await repo.saveRushResult({ id: "native-round2", score: 50, delivered: 5 });
  const stored = await repo.loadRushProfile();
  assert.equal(stored.best, 150);
  assert.equal(stored.delivered, 20);
  assert.equal(stored.style, "ice");
  assert.equal(await legacy.loadMiniGameBest(), 9999);
});

test("Gym Rush: web entry uses the same persistent repository as native", async () => {
  const repo = await codeLoader()<typeof import("../src/data/rushRepository.web")>("../src/data/rushRepository.web.ts");
  const round = { id: "browser-round1", score: 300, delivered: 40 };
  await repo.saveRushResult(round); await repo.saveRushResult(round);
  await repo.saveRushStyle("ember");
  assert.deepEqual(await repo.loadRushProfile(), { best: 300, delivered: 40, rounds: 1, style: "ember", lastRoundId: round.id });
});
