import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

interface GameEvent {
  tick: number; event: "move" | "spawn" | "judge" | "end"; timer: number; xpos: number; ei_sorte: string;
  mousekorb_xpos: number; zeit: number; punkte: number;
  st_normal: number; st_silber: number; st_gold: number; st_missed: number; st_kacke: number;
}
const read = (name: string): GameEvent[] =>
  JSON.parse(readFileSync(new URL(`reference/${name}.json`, import.meta.url), "utf8"));
const NAMES = ["caught", "missed", "edges", "late"];
const games = new Map(NAMES.map((name) => [name, read(name)]));

const POINTS: Record<string, number> = { normal: 1, silber: 5, gold: 10, kacke: -10 };
const COUNTERS = ["st_normal", "st_silber", "st_gold", "st_kacke", "st_missed"] as const;

/** Ogni valutazione con lo stato che ha prodotto, cioè l'evento di gioco successivo. */
function judgements(events: GameEvent[]) {
  const states = events.filter((e) => e.event !== "move");
  return states.flatMap((e, i) => (e.event === "judge" ? [{ before: e, after: states[i + 1]! }] : []));
}
const caught = (e: GameEvent) => e.mousekorb_xpos >= e.xpos - 32 && e.mousekorb_xpos <= e.xpos + 18;

test("riferimento: punti e contatori dell'originale seguono le regole del piano", () => {
  for (const [name, events] of games) {
    for (const { before, after } of judgements(events)) {
      const kind = before.ei_sorte;
      const where = `${name}, tick ${before.tick}`;
      assert.equal(after.punkte - before.punkte, caught(before) ? POINTS[kind] : 0, where);
      const counter = caught(before) ? `st_${kind}` : kind === "kacke" ? undefined : "st_missed";
      for (const key of COUNTERS) assert.equal(after[key] - before[key], key === counter ? 1 : 0, `${where}, ${key}`);
    }
  }
});

test("riferimento: ogni oggetto compare sia preso sia mancato", () => {
  const seen = new Set<string>();
  for (const events of games.values()) {
    for (const { before } of judgements(events)) seen.add(`${before.ei_sorte} ${caught(before) ? "preso" : "mancato"}`);
  }
  assert.deepEqual([...seen].sort(), Object.keys(POINTS).flatMap((k) => [`${k} mancato`, `${k} preso`]).sort());
});

test("riferimento: ogni partita arriva a zero e finisce", () => {
  for (const [name, events] of games) {
    const last = events.filter((e) => e.event !== "move").at(-1)!;
    assert.deepEqual([last.event, last.zeit], ["end", 0], name);
  }
});
