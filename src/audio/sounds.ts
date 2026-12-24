import type { Movie } from "../extract/swf.ts";
import { HEN_SOUNDS } from "../game/match.ts";
import { readSetting, writeSetting } from "../settings.ts";
import { EFFECTS, ENDINGS, type Effect } from "./effects.ts";
import { renderMusic } from "./music.ts";
import { Synth } from "./synth.ts";

/** Volumi da 0 a 100, come nelle opzioni. */
export interface Levels { sound: boolean; music: number; effects: number }

const DEFAULTS = { music: 60, effects: 80 };

function savedVolume(storage: Storage | undefined, name: "music" | "effects"): number {
  const saved = readSetting(storage, name);
  const volume = Number(saved);
  return saved?.trim() && volume >= 0 && volume <= 100 ? volume : DEFAULTS[name];
}

export function savedLevels(storage: Storage | undefined): Levels {
  return { sound: readSetting(storage, "sound") !== "off", music: savedVolume(storage, "music"), effects: savedVolume(storage, "effects") };
}

export function saveLevels({ sound, music, effects }: Levels, storage: Storage | undefined): void {
  writeSetting(storage, "sound", sound ? "on" : "off");
  writeSetting(storage, "music", String(music));
  writeSetting(storage, "effects", String(effects));
}

/** L'orecchio sente i rapporti, non le differenze: così anche la parte bassa del cursore si distingue. */
export const gainOf = (volume: number) => (volume / 100) ** 2;

/** Tutto l'audio del gioco: i versi originali delle galline, gli effetti e la musica. */
export class Sounds {
  private readonly context = new AudioContext();
  private readonly music = new GainNode(this.context);
  /** Abbassa la musica durante i finali, senza toccare il volume scelto. */
  private readonly duck = new GainNode(this.context);
  private readonly effects = new GainNode(this.context);
  private readonly synth = new Synth(this.context, this.effects);
  private readonly hens: Promise<AudioBuffer>[];
  private hen: AudioBufferSourceNode | undefined;
  private request = 0;
  private musicStarted = false;

  /** Va creato in risposta a un clic, altrimenti il browser blocca l'audio. */
  constructor(movie: Movie, levels: Levels, base = "./") {
    this.music.connect(this.duck).connect(this.context.destination);
    this.effects.connect(this.context.destination);
    this.music.gain.value = gainOf(levels.music);
    this.effects.gain.value = gainOf(levels.effects);
    this.hens = Array.from({ length: HEN_SOUNDS }, async (_, i) => {
      const sound = movie.characters[movie.exports[`huhn${i + 1}wav`]!];
      if (sound?.type !== "sound") throw new Error(`Manca il verso ${i + 1}`);
      const response = await fetch(base + sound.file);
      return this.context.decodeAudioData(await response.arrayBuffer());
    });
    for (const buffer of this.hens) buffer.catch((error) => console.error("Verso non caricato", error));
    this.setLevels(levels);
  }

  setLevels(levels: Levels): void {
    for (const name of ["music", "effects"] as const) {
      // Un salto netto si sentirebbe come uno schiocco.
      this[name].gain.setTargetAtTime(gainOf(levels[name]), this.context.currentTime, 0.02);
    }
    if (levels.sound && levels.music > 0) void this.startMusic();
  }

  /** Il verso di una gallina: uno alla volta, come nell'originale. */
  async cluck(number: number): Promise<void> {
    this.silence();
    const request = this.request;
    const buffer = await this.hens[number - 1]!.catch(() => undefined);
    if (!buffer || request !== this.request || !this.audible) return;
    this.hen = new AudioBufferSourceNode(this.context, { buffer });
    this.hen.connect(this.effects);
    this.hen.start();
  }

  /** Zittisce la gallina; effetti e musica continuano. */
  silence(): void {
    this.request++;
    this.hen?.stop();
    this.hen = undefined;
  }

  play(effect: Effect): void {
    if (!this.audible) return;
    const now = this.context.currentTime;
    EFFECTS[effect](this.synth, now);
    const ending = ENDINGS[effect];
    if (ending) this.duck.gain.setTargetAtTime(0.15, now, 0.05).setTargetAtTime(1, now + ending, 0.4);
  }

  /**
   * Ferma tutto a metà, o riprende da lì. Finché il browser non permette l'audio la ripresa non ha effetto:
   * va richiesta di nuovo al primo tocco o tasto.
   */
  setRunning(running: boolean): void {
    const change = running ? this.context.resume() : this.context.suspend();
    change.catch((error) => console.error("Audio non disponibile", error));
  }

  /** Da fermi i suoni si accumulerebbero, per poi partire tutti insieme alla ripresa. */
  private get audible(): boolean {
    return this.context.state === "running";
  }

  private async startMusic(): Promise<void> {
    if (this.musicStarted) return;
    this.musicStarted = true;
    try {
      const source = new AudioBufferSourceNode(this.context, { buffer: await renderMusic(), loop: true });
      source.connect(this.music);
      source.start();
    } catch (error) {
      console.error("Musica non disponibile", error);
    }
  }
}
