import assert from "node:assert/strict";
import { test } from "node:test";
import { Highscores, MAX_SCORES, type Score } from "../src/game/highscores.ts";

const score = (name: string, points: number): Score => ({ name, points, comment: "", date: "2026-12-22T20:00:00.000Z" });

function memory(initial?: string) {
  let value = initial ?? null;
  return { getItem: () => value, setItem: (_: string, next: string) => void (value = next) };
}

test("classifica: ordina per punti e, a parità, tiene prima chi è arrivato prima", () => {
  const scores = new Highscores(memory());
  assert.equal(scores.add(score("a", 10)), 0);
  assert.equal(scores.add(score("b", -5)), 1);
  assert.equal(scores.add(score("c", 10)), 1);
  assert.equal(scores.add(score("d", 30)), 0);
  assert.deepEqual(scores.list().map(({ name }) => name), ["d", "a", "c", "b"]);
});

test("classifica: tiene solo i primi e sopravvive alla riapertura", () => {
  const storage = memory();
  const scores = new Highscores(storage);
  for (let i = 0; i < MAX_SCORES; i++) scores.add(score(`n${i}`, i));
  assert.equal(scores.add(score("ultimo", 0)), undefined);
  assert.equal(scores.add(score("primo", 99)), 0);
  const reopened = new Highscores(storage).list();
  assert.equal(reopened.length, MAX_SCORES);
  assert.deepEqual([reopened[0]!.name, reopened.at(-1)!.name], ["primo", "n1"]);
});

test("classifica: dati rovinati o memoria bloccata non fermano il gioco", (t) => {
  t.mock.method(console, "error", () => {});
  assert.deepEqual(new Highscores(memory("{rotto")).list(), []);
  assert.deepEqual(new Highscores(memory('[null,{"name":1}]')).list(), []);
  const blocked = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
  for (const storage of [blocked, undefined]) {
    const scores = new Highscores(storage);
    scores.add(score("a", 1));
    scores.add(score("b", 2));
    assert.deepEqual(scores.list().map(({ name }) => name), ["b", "a"]);
  }
});
