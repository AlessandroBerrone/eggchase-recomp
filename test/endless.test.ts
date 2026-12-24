import assert from "node:assert/strict";
import { test } from "node:test";
import { EndlessMatch, MAX_LIVES, newMatch } from "../src/game/endless.ts";
import { Highscores } from "../src/game/highscores.ts";
import { Match, type Kind, type Luck } from "../src/game/match.ts";
import { fallHeight, within } from "../src/render/remaster/motion.ts";
import { matchStage } from "../src/render/stage.ts";

const ROLLS: Record<Kind, number> = { normal: 0, dropping: 60, silver: 80, gold: 95 };

/** Depone sempre dalla gallina al centro, ciò che dice `kinds`; finito l'elenco, uova normali. */
function lucky(kinds: Kind[]): Luck {
  const queue = [...kinds];
  return { integer: (n) => (n === 800 ? 400 : n === 100 ? ROLLS[queue.shift() ?? "normal"] : 0), fraction: () => 0 };
}

/** Il centro prende tutto ciò che cade lì, il bordo niente. */
const CATCH = 400;
const MISS = 100;

/** Gioca finché non sono caduti `count` oggetti. */
function land(match: Match, count: number, x: number): void {
  for (let done = 0; done < count;) {
    const falling = match.falling;
    match.step(x);
    if (falling && falling !== match.falling) done++;
  }
}

test("senza fine: ogni 10 uova di fila il moltiplicatore sale, fino a 5", () => {
  const match = new EndlessMatch(lucky([]));
  land(match, 10, CATCH);
  assert.deepEqual([match.score, match.combo, match.multiplier], [10, 10, 2]);
  land(match, 10, CATCH);
  assert.equal(match.score, 30);
  land(match, 40, CATCH);
  assert.deepEqual([match.multiplier, match.score], [5, 10 * (1 + 2 + 3 + 4 + 5 + 5)]);
});

test("senza fine: uova rotte ed escrementi costano una vita e azzerano la combo", () => {
  const match = new EndlessMatch(lucky(["normal", "dropping", "dropping", "normal"]));
  land(match, 1, CATCH);
  land(match, 1, MISS);
  assert.deepEqual([match.lives, match.combo], [3, 1], "schivare un escremento non costa niente");
  land(match, 1, CATCH);
  assert.deepEqual([match.lives, match.combo, match.score], [2, 0, -9]);
  land(match, 1, MISS);
  assert.deepEqual([match.lives, match.missed, match.bestCombo], [1, 1, 1]);
});

test("senza fine: l'uovo d'oro restituisce una vita, mai più del massimo", () => {
  const match = new EndlessMatch(lucky(["gold", "normal", "gold"]));
  land(match, 1, CATCH);
  assert.equal(match.lives, MAX_LIVES);
  land(match, 1, MISS);
  assert.equal(match.lives, MAX_LIVES - 1);
  land(match, 1, CATCH);
  assert.equal(match.lives, MAX_LIVES);
});

test("senza fine: finisce una volta sola, poco dopo l'ultima vita", () => {
  const match = new EndlessMatch(lucky([]));
  land(match, MAX_LIVES, MISS);
  assert.deepEqual([match.lives, match.phase, match.falling], [0, "playing", undefined]);
  const events = Array.from({ length: 200 }, () => match.step(MISS)).flat();
  assert.equal(match.phase, "over");
  assert.equal(events.filter(({ type }) => type === "over").length, 1);
  assert.equal(events.some(({ type }) => type === "cluck"), false);
});

test("senza fine: la caduta passa da 20 a 10 tick, un tick a livello, e non scade mai", () => {
  const match = new EndlessMatch(lucky([]));
  land(match, 1, CATCH);
  const lengths: number[] = [];
  for (let i = 0; i < 400; i++) {
    const before = match.tick;
    const { level } = match;
    land(match, 1, CATCH);
    lengths[level] = match.tick - before;
  }
  assert.deepEqual(lengths.slice(1, 13), [20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 10]);
  assert.equal(match.phase, "playing");
  assert.equal(match.pace, 2);
});

test("senza fine: a ogni velocità ciò che cade scende senza scatti in tutti gli stili", () => {
  const match = new EndlessMatch(lucky([]));
  let last = 0;
  let falling: Match["falling"];
  while (match.level < 13) {
    match.step(CATCH);
    if (!match.falling) continue;
    if (match.falling !== falling) last = 0;
    falling = match.falling;
    for (const progress of [0, 0.5, 0.99]) {
      const { frame, step } = falling;
      const at = Math.min(19, Math.max(0, frame - 2 + within(progress, step)));
      assert.ok(at >= last - 1e-9 && at - last <= step, `da ${last} a ${at}`);
      assert.ok(fallHeight(at) <= fallHeight(19));
      last = at;
      const clip = matchStage(match, { mouseX: 0, progress }).clips["ei_fall"]!;
      if (frame === 20) continue;
      assert.ok(Number.isInteger(clip.frame) && clip.frame! >= 1 && clip.frame! < 20, `fotogramma ${clip.frame}`);
      // Il fotogramma 1 è fermo in cima, come nell'originale.
      if (clip.frame! > 1) assert.ok(Math.abs(clip.frame! - 2 + clip.tween! - at) < 1e-6);
    }
  }
});

test("modalità: la partita classica resta quella dell'originale", () => {
  const match = newMatch("classic", lucky([]));
  assert.ok(!(match instanceof EndlessMatch));
  land(match, 40, CATCH);
  assert.deepEqual([match.score, match.pace, match.falling!.step], [40, 1, 1]);
});

test("modalità: ognuna ha la sua classifica", () => {
  const data = new Map<string, string>();
  const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
  new Highscores(storage, "endless").add({ name: "a", comment: "", points: 500, date: "" });
  assert.deepEqual(new Highscores(storage).list(), []);
  assert.equal(new Highscores(storage, "endless").list().length, 1);
});
