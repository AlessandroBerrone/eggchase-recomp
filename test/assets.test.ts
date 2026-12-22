import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Frame, Movie } from "../src/extract/swf.ts";

const assets = new URL("../assets/", import.meta.url);
const movie: Movie = JSON.parse(readFileSync(new URL("movie.json", assets), "utf8"));
const characters = Object.values(movie.characters);

test("risorse: il filmato è completo", () => {
  const counts: Record<string, number> = {};
  for (const { type } of characters) counts[type] = (counts[type] ?? 0) + 1;
  assert.deepEqual(counts, { sound: 9, bitmap: 17, shape: 49, font: 2, text: 10, button: 7, sprite: 25, edit: 22 });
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

test("risorse: ogni file citato esiste", () => {
  const files = characters.flatMap((c) =>
    c.type === "sound" ? [c.file] : c.type === "bitmap" ? [c.image, ...(c.alpha ? [c.alpha] : [])] : [],
  );
  assert.equal(files.length, 9 + 17 + 16);
  for (const file of files) assert.ok(existsSync(new URL(file, assets)), file);
});
