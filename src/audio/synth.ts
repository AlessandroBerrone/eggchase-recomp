export interface Note {
  /** Secondi dall'inizio. */
  at: number;
  /** Frequenza in hertz; con `to` scivola fin lì. */
  pitch: number;
  to?: number;
  /** Secondi fino al silenzio. */
  length: number;
  volume: number;
  wave?: OscillatorType;
  /** Quanto resta piena prima di spegnersi, da 0 (corda pizzicata) a 1 (fiato). */
  hold?: number;
}

export interface Noise {
  at: number;
  length: number;
  volume: number;
  filter: BiquadFilterType;
  /** Frequenza del filtro; con `to` scivola fin lì. */
  pitch: number;
  to?: number;
}

const ATTACK = 0.004;
/** Sotto non si sente più: le curve esponenziali non possono arrivare a zero. */
const SILENCE = 0.0005;

/** I suoni nuovi nascono qui, senza registrazioni: note e fruscii, dal vivo o dentro un OfflineAudioContext. */
export class Synth {
  private readonly context: BaseAudioContext;
  private readonly output: AudioNode;
  private readonly hiss: AudioBuffer;

  constructor(context: BaseAudioContext, output: AudioNode) {
    this.context = context;
    this.output = output;
    this.hiss = new AudioBuffer({ length: context.sampleRate, sampleRate: context.sampleRate });
    const samples = this.hiss.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  note({ at, pitch, to, length, volume, wave = "sine", hold = 0 }: Note): void {
    const source = new OscillatorNode(this.context, { type: wave, frequency: pitch });
    if (to !== undefined) source.frequency.setValueAtTime(pitch, at).exponentialRampToValueAtTime(to, at + length);
    source.connect(this.envelope(at, length, volume, hold));
    source.start(at);
    source.stop(at + length);
  }

  noise({ at, length, volume, filter, pitch, to }: Noise): void {
    const source = new AudioBufferSourceNode(this.context, { buffer: this.hiss, loop: true });
    const tone = new BiquadFilterNode(this.context, { type: filter, frequency: pitch });
    if (to !== undefined) tone.frequency.setValueAtTime(pitch, at).exponentialRampToValueAtTime(to, at + length);
    source.connect(tone).connect(this.envelope(at, length, volume, 0));
    // Ogni volta un punto diverso del fruscio: due colpi non suonano mai identici.
    source.start(at, Math.random());
    source.stop(at + length);
  }

  private envelope(at: number, length: number, volume: number, hold: number): GainNode {
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.setValueAtTime(SILENCE, at)
      .exponentialRampToValueAtTime(volume, at + ATTACK)
      .setValueAtTime(volume, at + ATTACK + (length - ATTACK) * hold * 0.8)
      .exponentialRampToValueAtTime(SILENCE, at + length);
    gain.connect(this.output);
    return gain;
  }
}
