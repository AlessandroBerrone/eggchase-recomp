import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Movie } from "../src/extract/swf.ts";
import { blinkAt, fallHeight, layingAt, popIn } from "../src/render/remaster/motion.ts";
import { displayList } from "../src/render/renderer.ts";

const movie: Movie = JSON.parse(readFileSync(new URL("../assets/movie.json", import.meta.url), "utf8"));

test("remaster: gli oggetti cadono come nell'originale", () => {
  const clip = displayList(movie.frames, 102).find(({ name }) => name === "ei_fall")!;
  const sprite = movie.characters[clip.character]!;
  assert.ok(sprite.type === "sprite");
  for (let frame = 1; frame <= 20; frame++) {
    const [egg] = displayList(sprite.frames, frame);
    const shape = movie.characters[egg!.character]!;
    assert.ok(shape.type === "shape");
    const center = (shape.bounds.yMin + shape.bounds.yMax) / 2;
    const y = (clip.matrix![5] + egg!.matrix![5] + center) / 20;
    assert.ok(Math.abs(fallHeight(frame - 1) - y) < 1, `fotogramma ${frame}: ${fallHeight(frame - 1)} invece di ${y}`);
  }
});

test("remaster: la gallina depone e torna ferma senza scatti", () => {
  assert.equal(layingAt(1, 0.5), 0);
  assert.equal(layingAt(2, 0), 0);
  assert.ok(layingAt(8, 0.5) > 0.99);
  assert.ok(layingAt(14, 1) < 0.01);
});

test("remaster: le animazioni di contorno restano nei limiti", () => {
  for (let time = 0; time < 20_000; time += 37) {
    const blink = blinkAt(time, time % 5);
    assert.ok(blink >= 0 && blink <= 1);
  }
  assert.equal(popIn(0), 0);
  assert.equal(popIn(1), 1);
});
