import assert from "node:assert/strict";
import { test } from "node:test";
import { Quality } from "../src/render/quality.ts";

/** Un dispositivo il cui tempo per fotogramma dipende dalla risoluzione, ma mai più svelto del suo schermo. */
function run(quality: Quality, refresh: number, cost: (factor: number) => number, frames = 2000): void {
  for (let i = 0; i < frames; i++) quality.sample(Math.max(refresh, cost(quality.factor)));
}

test("qualità: chi segue il proprio schermo resta alla risoluzione piena", () => {
  for (const hz of [60, 90, 120, 144]) {
    const quality = new Quality();
    run(quality, 1000 / hz, () => 5);
    assert.equal(quality.factor, 1);
  }
});

test("qualità: se i pixel pesano troppo, la risoluzione scende finché basta", () => {
  const quality = new Quality();
  // La schermata iniziale è leggera e mostra a che frequenza va lo schermo.
  run(quality, 1000 / 120, () => 5, 100);
  run(quality, 1000 / 120, (factor) => 14 * factor ** 2);
  assert.ok(quality.factor < 1 && 14 * quality.factor ** 2 < (1000 / 120) * 1.3, String(quality.factor));
});

test("qualità: con il risparmio energetico a 30 Hz abbassarla non serve, e torna piena", () => {
  const quality = new Quality();
  run(quality, 1000 / 30, () => 5);
  assert.equal(quality.factor, 1);
});
