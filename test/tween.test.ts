import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Movie } from "../src/extract/swf.ts";
import { Match } from "../src/game/match.ts";
import { between, displayList } from "../src/render/renderer.ts";
import { matchStage } from "../src/render/stage.ts";

const movie: Movie = JSON.parse(readFileSync(new URL("../assets/movie.json", import.meta.url), "utf8"));

test("2001: fra due fotogrammi l'uovo scende con continuità", () => {
  const sprite = movie.characters[107]!;
  assert.ok(sprite.type === "sprite");
  const [from, to] = [displayList(sprite.frames, 9), displayList(sprite.frames, 10)];
  const height = (t: number) => between(from, to, t)[0]!.matrix![5];
  assert.equal(height(0), from[0]!.matrix![5]);
  assert.equal(height(1), to[0]!.matrix![5]);
  assert.ok(height(0.25) > height(0) && height(0.75) > height(0.25) && height(1) > height(0.75));
});

test("2001: senza puntatore dal vivo la scena resta quella dell'originale", () => {
  const match = new Match();
  for (let i = 0; i < 120; i++) match.step(300);
  const stage = matchStage(match);
  assert.equal(stage.tween, undefined);
  assert.ok(Object.values(stage.clips).every(({ tween }) => tween === undefined));
  assert.equal(stage.clips["korb_vg"]!.x, 300 - 66);
  assert.equal(matchStage(match, { mouseX: 310.5, progress: 0.5 }).clips["korb_vg"]!.x, 310.5 - 66);
});
