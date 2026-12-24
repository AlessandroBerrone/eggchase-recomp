import { Synth, type Note } from "./synth.ts";

/**
 * La musica: un motivo da aia in sol maggiore, scritto per questo gioco.
 * Ogni battuta ha otto crome. Una nota è "altezza:crome", "-" è una pausa.
 */
export interface Bar { chord: Chord; melody: string }
type Chord = keyof typeof CHORDS;

const BEATS_PER_MINUTE = 126;
const QUAVER = 30 / BEATS_PER_MINUTE;
export const QUAVERS = 8;
/** La seconda croma di ogni coppia arriva un po' in ritardo: dà il passo ballabile. */
const SWING = 0.16;
/** Quanto può risuonare un pezzo oltre la sua ultima battuta, in secondi. */
const TAIL = 0.5;
const PIECE_BARS = 4;
/** Basta per questi strumenti, e occupa meno memoria della frequenza piena. */
const SAMPLE_RATE = 32_000;

/** Basso sul primo e sul terzo tempo, poi le tre note dell'accordo. */
export const CHORDS = {
  G: { bass: ["G2", "D3"], notes: ["B3", "D4", "G4"] },
  C: { bass: ["C3", "G2"], notes: ["C4", "E4", "G4"] },
  D: { bass: ["D3", "A2"], notes: ["A3", "D4", "F#4"] },
  Em: { bass: ["E3", "B2"], notes: ["B3", "E4", "G4"] },
  A: { bass: ["A2", "E3"], notes: ["A3", "C#4", "E4"] },
} as const;

const OPENING: Bar[] = [
  { chord: "G", melody: "B4:2 D5:1 G5:1 E5:2 D5:2" },
  { chord: "G", melody: "B4:1 D5:1 B4:1 A4:1 G4:2 -:2" },
  { chord: "C", melody: "E4:1 G4:1 C5:2 E5:2 D5:1 C5:1" },
  { chord: "G", melody: "B4:3 A4:1 B4:2 -:2" },
  { chord: "Em", melody: "G5:2 F#5:1 E5:1 B4:2 E5:2" },
  { chord: "C", melody: "E5:1 D5:1 C5:1 E5:1 G5:2 E5:2" },
];
const QUESTION: Bar[] = [
  { chord: "D", melody: "F#5:2 D5:1 E5:1 F#5:1 A5:1 F#5:2" },
  { chord: "D", melody: "E5:1 D5:1 C5:1 A4:1 D5:2 -:2" },
];
const ANSWER: Bar[] = [
  { chord: "D", melody: "A5:2 F#5:1 D5:1 C5:1 A4:1 F#4:2" },
  { chord: "G", melody: "G4:2 B4:1 D5:1 G5:2 -:2" },
];
const MIDDLE: Bar[] = [
  { chord: "C", melody: "E5:3 G5:1 E5:2 C5:2" },
  { chord: "C", melody: "G4:2 C5:2 E5:4" },
  { chord: "G", melody: "D5:3 E5:1 D5:2 B4:2" },
  { chord: "G", melody: "G4:2 B4:2 D5:4" },
  { chord: "A", melody: "C#5:2 E5:2 A5:3 G5:1" },
  { chord: "A", melody: "E5:2 C#5:1 E5:1 A4:4" },
  { chord: "D", melody: "D5:1 E5:1 F#5:1 G5:1 A5:2 F#5:2" },
  { chord: "D", melody: "D5:2 A4:1 C5:1 D5:2 -:2" },
];
export const TUNE: readonly Bar[] = [...OPENING, ...QUESTION, ...OPENING, ...ANSWER, ...MIDDLE, ...OPENING, ...ANSWER];

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function pitchOf(name: string): number {
  const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name) ?? [];
  if (!letter) throw new Error(`Nota sconosciuta: ${name}`);
  const semitone = SEMITONES[letter]! + (sharp ? 1 : 0) + 12 * (Number(octave) + 1);
  return 440 * 2 ** ((semitone - 69) / 12);
}

export function readMelody(melody: string): { name: string; length: number }[] {
  return melody.split(" ").map((item) => {
    const [name, length] = item.split(":");
    return { name: name!, length: Number(length) };
  });
}

/** Il momento di una croma, contata dall'inizio del brano. */
const timeOf = (quaver: number) => (quaver + (quaver % 2) * SWING) * QUAVER;

/**
 * Suona tutto il brano una volta sola in un AudioBuffer, che poi si ripete senza costare quasi niente.
 * Si procede a pezzi: con tutte le note insieme il browser le scorre a ogni istante e ci mette dieci volte tanto.
 */
export async function renderMusic(): Promise<AudioBuffer> {
  const pieceLength = PIECE_BARS * QUAVERS * QUAVER;
  const length = Math.round(TUNE.length * QUAVERS * QUAVER * SAMPLE_RATE);
  const buffer = new AudioBuffer({ length, sampleRate: SAMPLE_RATE });
  const samples = buffer.getChannelData(0);
  for (let first = 0; first < TUNE.length; first += PIECE_BARS) {
    const context = new OfflineAudioContext(1, Math.ceil((pieceLength + TAIL) * SAMPLE_RATE), SAMPLE_RATE);
    const synth = new Synth(context, context.destination);
    TUNE.slice(first, first + PIECE_BARS).forEach((bar, i) => playBar(synth, bar, i * QUAVERS, MIDDLE.includes(bar)));
    const piece = (await context.startRendering()).getChannelData(0);
    const start = Math.round((first / PIECE_BARS) * pieceLength * SAMPLE_RATE);
    // La coda dell'ultimo pezzo finisce sull'inizio del brano: così il giro si chiude senza stacchi.
    for (let i = 0; i < piece.length; i++) samples[(start + i) % length]! += piece[i]!;
  }
  return buffer;
}

function playBar(synth: Synth, { chord, melody }: Bar, start: number, soft: boolean): void {
  let quaver = start;
  for (const { name, length } of readMelody(melody)) {
    if (name !== "-") lead(synth, timeOf(quaver), pitchOf(name), length * QUAVER, soft);
    quaver += length;
  }
  const { bass, notes } = CHORDS[chord];
  bass.forEach((name, i) => {
    synth.note({ at: timeOf(start + i * 4), pitch: pitchOf(name), length: 0.42, volume: 0.2, wave: "triangle", hold: 0.3 });
  });
  for (const beat of [2, 6]) {
    notes.forEach((name, i) => {
      synth.note({ at: timeOf(start + beat) + i * 0.012, pitch: pitchOf(name), length: 0.2, volume: 0.045, wave: "triangle" });
    });
    synth.noise({ at: timeOf(start + beat), length: 0.06, volume: 0.05, filter: "highpass", pitch: 5000 });
  }
  for (const quaver of [3, 7]) synth.noise({ at: timeOf(start + quaver), length: 0.03, volume: 0.025, filter: "highpass", pitch: 7000 });
}

/** Di solito una marimba; nella parte centrale un fischio più morbido. */
function lead(synth: Synth, at: number, pitch: number, length: number, soft: boolean): void {
  const note: Note = { at, pitch, length: Math.max(0.3, length), volume: 0.16 };
  if (soft) {
    synth.note({ ...note, length, volume: 0.12, hold: 0.8 });
    synth.note({ ...note, length, volume: 0.03, wave: "triangle", hold: 0.6 });
  } else {
    synth.note(note);
    synth.note({ ...note, pitch: pitch * 4, length: 0.07, volume: 0.05 });
  }
}
