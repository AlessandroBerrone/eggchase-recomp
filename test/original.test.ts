import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { ORIGINAL_SHA256, sha256, swfFromProjector } from "../src/extract/projector.ts";
import { extractSwf, type Frame } from "../src/extract/swf.ts";

const path = new URL("../original/EggHunt.exe", import.meta.url);
const skip = existsSync(path) ? false : "manca original/EggHunt.exe";

test("originale: contenuto completo e ripetibile", { skip }, () => {
  const exe = readFileSync(path);
  assert.equal(sha256(exe), ORIGINAL_SHA256);
  const first = extractSwf(swfFromProjector(exe));
  assert.deepEqual(extractSwf(swfFromProjector(exe)), first);

  const { movie, files } = first;
  const characters = Object.values(movie.characters);
  const counts: Record<string, number> = {};
  for (const { type } of characters) counts[type] = (counts[type] ?? 0) + 1;
  assert.deepEqual(counts, { sound: 9, bitmap: 17, shape: 49, font: 2, text: 10, button: 7, sprite: 25, edit: 22 });
  assert.equal(files.size, 17 + 16 + 9);
  assert.deepEqual([movie.version, movie.frameRate, movie.bounds.xMax / 20, movie.bounds.yMax / 20], [5, 25, 800, 600]);
  assert.equal(movie.frames.length, 107);
  assert.equal(movie.exports["huhn1wav"], 9);

  const blocks = (frames: Frame[]) => frames.reduce((n, f) => n + f.actions.length, 0);
  const scripts = characters.reduce(
    (n, c) => n + (c.type === "sprite" ? blocks(c.frames) : c.type === "button" ? c.actions.length : 0),
    blocks(movie.frames),
  );
  assert.equal(scripts, 46);
});
