import type { Kind } from "../game/match.ts";
import type { Synth } from "./synth.ts";

/** Una presa per ogni tipo di oggetto, più l'uovo che si rompe sull'erba. */
export type Effect = Kind | "broken";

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
};
