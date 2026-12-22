import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Match, OFFSTAGE, type Kind, type Luck, type PopupName } from "../src/game/match.ts";
import { decode, type Observation } from "../tools/reference/encoding.ts";

type Observed = Extract<Observation, { values: unknown }>;
const NAMES = ["caught", "missed", "edges", "late"];
const games = new Map(NAMES.map((name) => {
  const rows = JSON.parse(readFileSync(new URL(`reference/${name}.json`, import.meta.url), "utf8"));
  return [name, decode(rows)];
}));

const POINTS: Record<string, number> = { normal: 1, silber: 5, gold: 10, kacke: -10 };
const COUNTERS = ["st_normal", "st_silber", "st_gold", "st_kacke", "st_missed"] as const;

const number = (o: Observed, key: string) => Number(o.values[key]);

/** Ogni valutazione con lo stato che ha prodotto, cioè l'osservazione successiva. */
function judgements(game: Observation[]) {
  const states = game.filter((o): o is Observed => o.event !== "move");
  return states.flatMap((o, i) => (o.event === "judge" ? [{ before: o, after: states[i + 1]!, kind: String(o.values["ei_sorte"]) }] : []));
}
const caught = (o: Observed) => {
  const offset = number(o, "mousekorb_xpos") - number(o, "xpos");
  return offset >= -32 && offset <= 18;
};

test("riferimento: punti e contatori dell'originale seguono le regole del piano", () => {
  for (const [name, game] of games) {
    for (const { before, after, kind } of judgements(game)) {
      const where = `${name}, tick ${before.tick}`;
      assert.equal(number(after, "punkte") - number(before, "punkte"), caught(before) ? POINTS[kind] : 0, where);
      const counter = caught(before) ? `st_${kind}` : kind === "kacke" ? undefined : "st_missed";
      for (const key of COUNTERS) assert.equal(number(after, key) - number(before, key), key === counter ? 1 : 0, `${where}, ${key}`);
    }
  }
});

test("riferimento: ogni oggetto compare sia preso sia mancato", () => {
  const seen = new Set<string>();
  for (const game of games.values()) {
    for (const { before, kind } of judgements(game)) seen.add(`${kind} ${caught(before) ? "preso" : "mancato"}`);
  }
  assert.deepEqual([...seen].sort(), Object.keys(POINTS).flatMap((k) => [`${k} mancato`, `${k} preso`]).sort());
});

const KINDS: Record<string, Kind> = { normal: "normal", silber: "silver", gold: "gold", kacke: "dropping" };
const FALLING: Record<Kind, string> = { normal: "ei_fall", silver: "ei_silber_fall", gold: "ei_gold_fall", dropping: "kacke" };
const POPUPS: Record<PopupName, string> = {
  one1: "punkt1", one2: "punkt2", one3: "punkt3", five: "5punkte", ten: "10punkte", minus: "minuspunkte",
};
/** L'originale nasconde le clip in vari punti fuori dallo schermo: qui valgono tutti uguale. */
const visible = (x: number) => (x < -100 ? OFFSTAGE : x);

/** Ripete nella partita le stesse scelte casuali fatte dall'originale. */
function luckOf(game: Observation[]): Luck {
  const spawns = game.filter((o): o is Observed => o.event === "spawn");
  const rolls = spawns.flatMap((o) => {
    const place = { 133: 0, 267: 200, 400: 334, 533: 467, 666: 600 }[number(o, "xpos")]!;
    const kind = { normal: 0, kacke: 60, silber: 80, gold: 95 }[String(o.values["ei_sorte"])]!;
    return [place, 0, kind];
  });
  const splats = judgements(game)
    .filter(({ before, kind }) => !caught(before) && kind !== "kacke")
    .map(({ after }) => number(after, "eikaputt"));
  return { integer: () => rolls.shift()!, fraction: () => splats.shift()! };
}

for (const [name, game] of games) {
  test(`logica: la partita "${name}" coincide con l'originale a ogni fotogramma`, () => {
    const states = new Map<number, Observed>(); // a inizio tick, prima della presa
    const results = new Map<number, Observed>(); // a fine tick
    const moves = new Map<number, number>();
    for (const o of game) {
      if (o.event === "move") {
        moves.set(o.tick, o.x);
        continue;
      }
      if (o.event === "state") states.set(o.tick, o);
      results.set(o.tick, o);
    }
    const last = Math.max(...results.keys());
    const match = new Match(luckOf(game), states.get(1)!.timer - 40);
    let mouse = 453; // il clic su START
    let compared = 0;
    for (let tick = 1; tick <= last; tick++) {
      match.step(mouse);
      mouse = moves.get(tick) ?? mouse;
      const o = results.get(tick)!;
      const expected: Record<string, unknown> = {};
      const actual: Record<string, unknown> = {};
      const check = (key: string, value: unknown, original: unknown) => {
        actual[key] = value;
        expected[key] = original;
      };
      check("fase finale", match.phase === "over", o.event === "end");
      check("punti", match.score, number(o, "punkte"));
      check("mancate", match.missed, number(o, "st_missed"));
      for (const [original, kind] of Object.entries(KINDS)) check(kind, match.caught[kind], number(o, `st_${original}`));
      if (match.phase !== "over") {
        match.hens.forEach((frame, i) => check(`gallina ${i + 1}`, frame, number(o, `huhn${i + 1}.frame`)));
        // Mouse e tempo letti in questo tick si osservano in quello dopo.
        const next = states.get(tick + 1)!;
        if (match.phase === "playing") {
          check("cesto", match.basketX, number(next, "mousekorb_xpos"));
          check("tempo", match.secondsLeft, number(next, "zeit"));
        }
      }
      if (tick > 99) {
        for (const [popup, clip] of Object.entries(POPUPS)) {
          const { x, frame } = match.popups[popup as PopupName];
          check(clip, [visible(x), frame], [visible(number(o, `${clip}.x`)), number(o, `${clip}.frame`)]);
        }
      }
      if (match.falling) {
        const { kind, x, frame } = match.falling;
        const clip = FALLING[kind];
        check("caduta", [frame === 20 ? OFFSTAGE : x, frame], [number(o, `${clip}.x`), number(o, `${clip}.frame`)]);
        for (const [stain, original] of [["egg1", "eikaputt1"], ["egg2", "eikaputt2"], ["dropping", "kackeboden"]] as const) {
          check(original, visible(match.stains[stain]), visible(number(o, `${original}.x`)));
        }
      }
      compared += Object.keys(actual).length;
      assert.deepEqual(actual, expected, `tick ${tick}`);
    }
    assert.equal(match.phase, "over");
    assert.ok(compared > 30_000, `solo ${compared} confronti`);
  });
}
