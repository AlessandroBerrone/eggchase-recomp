import assert from "node:assert/strict";
import { test } from "node:test";
import { endCue, timeCue } from "../src/audio/cues.ts";
import { CHORDS, pitchOf, QUAVERS, readMelody, TUNE } from "../src/audio/music.ts";
import { gainOf, savedLevels, saveLevels } from "../src/audio/sounds.ts";
import { EndlessMatch } from "../src/game/endless.ts";
import { Match, type Luck } from "../src/game/match.ts";

test("ogni battuta della musica dura otto crome e usa note valide", () => {
  assert.equal(TUNE.length, 32);
  for (const { chord, melody } of TUNE) {
    const notes = readMelody(melody);
    assert.equal(notes.reduce((sum, { length }) => sum + length, 0), QUAVERS, melody);
    for (const name of [...notes.map((note) => note.name).filter((name) => name !== "-"), ...CHORDS[chord].bass, ...CHORDS[chord].notes]) {
      assert.ok(pitchOf(name) > 80 && pitchOf(name) < 1000, name);
    }
  }
  assert.equal(pitchOf("A4"), 440);
});

function memory(values: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(values));
  return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value) } as unknown as Storage;
}

test("i volumi si ricordano, e un valore rovinato torna quello iniziale", () => {
  const storage = memory();
  assert.deepEqual(savedLevels(storage), { sound: true, music: 60, effects: 80 });
  saveLevels({ sound: false, music: 0, effects: 30 }, storage);
  assert.deepEqual(savedLevels(storage), { sound: false, music: 0, effects: 30 });
  assert.deepEqual(savedLevels(memory({ "eggchase.music": "forte", "eggchase.effects": "900" })), { sound: true, music: 60, effects: 80 });
  assert.equal(gainOf(0), 0);
  assert.equal(gainOf(100), 1);
});

test("la partita annuncia ogni presa e ogni oggetto mancato", () => {
  // Sempre la gallina a sinistra, sempre un uovo d'oro.
  const luck: Luck = { integer: (n) => (n === 100 ? 99 : 0), fraction: () => 0 };
  for (const [mouse, type] of [[133, "caught"], [700, "missed"]] as const) {
    const match = new Match(luck);
    const events = [];
    while (match.phase !== "over") events.push(...match.step(mouse));
    const judged = events.filter((event) => event.type === "caught" || event.type === "missed");
    assert.ok(judged.length > 50);
    assert.ok(judged.every((event) => event.type === type && event.kind === "gold"));
    assert.equal(judged.length, type === "caught" ? match.caught.gold : match.missed);
  }
});

test("il tempo si sente nel conto alla rovescia e negli ultimi 10 secondi", () => {
  const cuesOf = (match: Match) => {
    const cues = [];
    while (match.phase !== "over") {
      const { secondsLeft } = match;
      match.step(700);
      const cue = timeCue(match, secondsLeft);
      if (cue) cues.push(cue);
    }
    return cues;
  };
  const start = ["count", "count", "count", "go"];
  assert.deepEqual(cuesOf(new Match()), [...start, ...Array.from({ length: 10 }, () => "tick")]);
  assert.deepEqual(cuesOf(new EndlessMatch()), start);
});

test("il finale festeggia solo un record di punti o un obiettivo", () => {
  assert.equal(endCue({ improved: new Set(), reached: [] }), "over");
  assert.equal(endCue({ improved: new Set(["gold"]), reached: [] }), "over");
  assert.equal(endCue({ improved: new Set(["score"]), reached: [] }), "triumph");
  assert.equal(endCue({ improved: new Set(), reached: ["first"] }), "triumph");
});
