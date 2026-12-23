import type { Movie } from "./extract/swf.ts";
import { HEN_SOUNDS } from "./game/match.ts";

/** I versi delle galline: uno alla volta, come nell'originale. */
export class HenSounds {
  private readonly context = new AudioContext();
  private readonly buffers: Promise<AudioBuffer>[];
  private playing: AudioBufferSourceNode | undefined;
  private request = 0;

  /** Va creato in risposta a un clic, altrimenti il browser blocca l'audio. */
  constructor(movie: Movie, base = "./") {
    this.buffers = Array.from({ length: HEN_SOUNDS }, async (_, i) => {
      const sound = movie.characters[movie.exports[`huhn${i + 1}wav`]!];
      if (sound?.type !== "sound") throw new Error(`Manca il verso ${i + 1}`);
      const response = await fetch(base + sound.file);
      return this.context.decodeAudioData(await response.arrayBuffer());
    });
    for (const buffer of this.buffers) buffer.catch((error) => console.error("Verso non caricato", error));
  }

  async play(number: number): Promise<void> {
    this.stop();
    const request = this.request;
    const buffer = await this.buffers[number - 1]!.catch(() => undefined);
    if (!buffer || request !== this.request) return;
    this.playing = new AudioBufferSourceNode(this.context, { buffer });
    this.playing.connect(this.context.destination);
    this.playing.start();
  }

  /** Ferma il suono a metà, e lo riprende da lì. */
  setPaused(paused: boolean): void {
    const change = paused ? this.context.suspend() : this.context.resume();
    change.catch((error) => console.error("Audio non disponibile", error));
  }

  /** Con il gamepad la partita può iniziare prima che il browser permetta l'audio: si riprova al primo tocco o tasto. */
  unlock(): void {
    if (this.context.state === "suspended") this.setPaused(false);
  }

  stop(): void {
    this.request++;
    this.playing?.stop();
    this.playing = undefined;
  }
}
