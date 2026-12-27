import assert from "node:assert/strict";
import { test } from "node:test";
import type { Kind } from "../src/game/match.ts";
import { EndlessMatch } from "../src/game/endless.ts";
import { CLASSIC_GOALS, ENDLESS_GOALS, Progress, type Result } from "../src/game/progress.ts";

const POINTS: Record<Kind, number> = { normal: 1, silver: 5, gold: 10, dropping: -10 };
function result(missed: number, some: Partial<Record<Kind, number>>): Result {
  const caught = { normal: 0, silver: 0, gold: 0, dropping: 0, ...some };
  return { missed, caught, score: (Object.keys(POINTS) as Kind[]).reduce((sum, kind) => sum + caught[kind] * POINTS[kind], 0) };
}

function memory(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
}
const classic = (storage: ConstructorParameters<typeof Progress>[0]) => new Progress(storage, "classic", CLASSIC_GOALS);

test("record: la prima partita li stabilisce, le altre li migliorano solo se fanno meglio", () => {
  const progress = classic(memory());
  assert.equal(progress.record(result(30, { normal: 20, silver: 2 })).improved.size, 0);
  const { improved } = progress.record(result(25, { normal: 18, silver: 3, dropping: 1 }));
  assert.deepEqual([...improved].sort(), ["missed", "silver"]);
  assert.deepEqual(progress.records.best, { score: 30, normal: 20, silver: 3, gold: 0, eggs: 22, missed: 25, clean: 22 });
  assert.deepEqual(progress.records.totals, { matches: 2, eggs: 43, gold: 0 });
});

test("record: un punteggio pari non è un nuovo record", () => {
  const progress = classic(memory());
  progress.record(result(3, { normal: 10 }));
  assert.equal(progress.record(result(3, { normal: 10 })).improved.size, 0);
});

test("record: valgono anche i punteggi già in classifica", () => {
  const progress = classic(memory());
  progress.include(120);
  progress.include(undefined);
  assert.ok(!progress.record(result(9, { normal: 40 })).improved.has("score"));
  assert.equal(progress.records.best.score, 120);
});

test("obiettivi: si raggiungono una volta sola e restano alla riapertura", () => {
  const storage = memory();
  const progress = classic(storage);
  assert.deepEqual(progress.record(result(0, { normal: 40, silver: 2, gold: 5 })).reached, ["first", "score50", "score100", "gold5", "clean", "perfect"]);
  assert.deepEqual(progress.record(result(0, { normal: 40, silver: 2, gold: 5 })).reached, []);
  const reopened = classic(storage);
  assert.deepEqual(reopened.goals.filter((goal) => !reopened.done(goal)).map(({ id }) => id), ["matches10", "eggs1000", "gold50", "score150"]);
});

test("obiettivi: un escremento preso o un uovo mancato bastano a perdere quelli perfetti", () => {
  const { reached } = classic(memory()).record(result(1, { normal: 50, dropping: 1 }));
  assert.deepEqual(reached, ["first"]);
});

const endless = (storage: ConstructorParameters<typeof Progress>[0]) => new Progress(storage, "endless", ENDLESS_GOALS);

test("obiettivi senza fine: livello e combo contano, e restano alla riapertura", () => {
  const storage = memory();
  const played = { ...result(3, { normal: 60 }), level: 5, bestCombo: 40 };
  assert.deepEqual(endless(storage).record(played).reached, ["first", "level5", "combo40", "clean60"]);
  const reopened = endless(storage);
  assert.deepEqual([reopened.records.best.level, reopened.records.best.bestCombo], [5, 40]);
  assert.deepEqual(reopened.record({ ...result(3, { normal: 20 }), level: 2, bestCombo: 9 }).reached, []);
  assert.deepEqual([reopened.records.best.level, reopened.records.best.bestCombo], [5, 40]);
});

test("obiettivi senza fine: una partita vera porta con sé livello e combo", () => {
  // Sempre uova normali dalla gallina al centro: 135 prese, poi tutte mancate.
  const match = new EndlessMatch({ integer: (n) => (n === 800 ? 400 : 0), fraction: () => 0 });
  while (match.phase !== "over") match.step(match.bestCombo < 135 ? 400 : 100);
  const { reached } = endless(memory()).record(match);
  assert.deepEqual(reached, ["first", "level5", "score250", "combo40", "clean60", "level10"]);
});

test("obiettivi senza fine: i record salvati prima che esistessero valgono ancora", () => {
  const saved = JSON.stringify({ best: { score: 300, eggs: 50, clean: 0 }, totals: { matches: 12, eggs: 400, gold: 20 } });
  const progress = endless(memory({ "eggchase.progress.endless": saved }));
  assert.deepEqual(progress.goals.filter((goal) => progress.done(goal)).map(({ id }) => id), ["first", "matches10", "score250"]);
  assert.deepEqual(progress.record({ ...result(3, { normal: 30 }), level: 5, bestCombo: 20 }).reached, ["level5"]);
});

test("record: ogni modalità ha i suoi, e due schede aperte non si cancellano a vicenda", () => {
  const storage = memory();
  const [first, second] = [classic(storage), classic(storage)];
  first.record(result(5, { normal: 10 }));
  second.record(result(5, { normal: 10 }));
  assert.equal(second.records.totals.matches, 2);
  assert.equal(new Progress(storage, "altra", CLASSIC_GOALS).records.totals.matches, 0);
});

test("record: dati rovinati o memoria bloccata non fermano il gioco", (t) => {
  t.mock.method(console, "error", () => {});
  for (const text of ["{rotto", "[]", "3", '{"best":null,"totals":{"matches":"x"}}']) {
    assert.deepEqual(classic(memory({ "eggchase.progress.classic": text })).records, { best: {}, totals: { matches: 0, eggs: 0, gold: 0 } });
  }
  const blocked = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
  for (const storage of [blocked, undefined]) {
    const progress = classic(storage);
    progress.record(result(5, { normal: 10 }));
    progress.record(result(5, { normal: 12 }));
    assert.deepEqual([progress.records.totals.matches, progress.records.best.normal], [2, 12]);
  }
});
