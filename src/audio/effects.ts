import type { Kind } from "../game/match.ts";
import type { Synth } from "./synth.ts";

/** Una presa per ogni tipo di oggetto, l'uovo che si rompe sull'erba, il tempo che passa e i due finali. */
export type Effect = Kind | "broken" | "count" | "go" | "tick" | "over" | "triumph";

/** Quanto durano i finali, in secondi: intanto la musica si abbassa. */
export const ENDINGS: Readonly<Partial<Record<Effect, number>>> = { over: 1.5, triumph: 2.2 };

/** Una nota dei finali, con l'ottava sopra che la schiarisce. */
function chime(synth: Synth, at: number, pitch: number, length: number, volume = 0.2): void {
  synth.note({ at, pitch, length, volume, wave: "triangle", hold: 0.3 });
  synth.note({ at, pitch: pitch * 2, length: length * 0.7, volume: volume * 0.35 });
}

export const EFFECTS: Readonly<Record<Effect, (synth: Synth, at: number) => void>> = {
  /** Un "pop" che sale, con il colpetto sul vimini del cesto. */
  normal(synth, at) {
    synth.note({ at, pitch: 380, to: 860, length: 0.13, volume: 0.5 });
    synth.noise({ at, length: 0.05, volume: 0.35, filter: "bandpass", pitch: 1400 });
  },
  /** Due rintocchi. */
  silver(synth, at) {
    for (const [i, pitch] of [1318.5, 1975.5].entries()) {
      synth.note({ at: at + i * 0.08, pitch, length: 0.4, volume: 0.28, wave: "triangle" });
      synth.note({ at: at + i * 0.08, pitch: pitch * 2.76, length: 0.12, volume: 0.08 });
    }
  },
  /** Un arpeggio che sale e luccica: vale dieci punti e si deve sentire. */
  gold(synth, at) {
    for (const [i, pitch] of [784, 987.8, 1174.7, 1568, 1975.5].entries()) {
      const last = i === 4;
      synth.note({ at: at + i * 0.065, pitch, length: last ? 0.8 : 0.35, volume: 0.24, wave: "triangle" });
      synth.note({ at: at + i * 0.065, pitch: pitch * 2, length: last ? 0.6 : 0.2, volume: 0.09 });
    }
  },
  /** Dieci punti in meno: un verso che scende e si spiaccica. */
  dropping(synth, at) {
    synth.note({ at, pitch: 230, to: 75, length: 0.38, volume: 0.45, wave: "triangle", hold: 0.6 });
    synth.note({ at, pitch: 236, to: 72, length: 0.38, volume: 0.12, wave: "sawtooth", hold: 0.4 });
    synth.noise({ at, length: 0.2, volume: 0.5, filter: "lowpass", pitch: 900, to: 180 });
  },
  /** Il guscio che si crepa, poi il tuorlo sull'erba. */
  broken(synth, at) {
    for (const [delay, volume] of [[0, 0.6], [0.022, 0.35], [0.05, 0.25]] as const) {
      synth.noise({ at: at + delay, length: 0.03, volume, filter: "highpass", pitch: 2600 });
    }
    synth.noise({ at: at + 0.03, length: 0.24, volume: 0.7, filter: "lowpass", pitch: 1100, to: 200 });
  },
  /** 3, 2, 1. */
  count(synth, at) {
    synth.note({ at, pitch: 587.3, length: 0.2, volume: 0.32, wave: "triangle", hold: 0.2 });
  },
  /** Via: la stessa nota un'ottava sopra, più lunga. */
  go(synth, at) {
    synth.note({ at, pitch: 1174.7, length: 0.55, volume: 0.32, wave: "triangle", hold: 0.4 });
    synth.note({ at, pitch: 784, length: 0.55, volume: 0.16, wave: "triangle", hold: 0.4 });
  },
  /** Un colpo di legnetto, più discreto delle prese: suona ogni secondo. */
  tick(synth, at) {
    synth.note({ at, pitch: 1250, to: 1000, length: 0.06, volume: 0.3 });
    synth.noise({ at, length: 0.02, volume: 0.15, filter: "bandpass", pitch: 2600 });
  },
  /** Quattro note che scendono e si posano. */
  over(synth, at) {
    for (const [i, pitch] of [784, 659.3, 587.3].entries()) chime(synth, at + i * 0.18, pitch, 0.35);
    for (const pitch of [392, 493.9, 587.3]) chime(synth, at + 0.6, pitch, 0.9, 0.12);
  },
  /** Una piccola fanfara che sale. */
  triumph(synth, at) {
    for (const [i, pitch] of [587.3, 587.3, 587.3, 784].entries()) chime(synth, at + i * 0.13, pitch, i === 3 ? 0.4 : 0.14);
    chime(synth, at + 0.72, 659.3, 0.18);
    chime(synth, at + 0.88, 784, 0.18);
    for (const pitch of [493.9, 587.3, 784, 987.8]) chime(synth, at + 1.04, pitch, 1.15, 0.12);
    for (const [i, pitch] of [1568, 1975.5, 2349.3].entries()) synth.note({ at: at + 1.15 + i * 0.09, pitch, length: 0.5, volume: 0.06 });
  },
};
