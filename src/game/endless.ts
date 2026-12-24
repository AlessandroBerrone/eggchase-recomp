import { FALL_FRAMES, Match, POINTS, realLuck, type Kind, type Luck, type MatchEvent, type Mode } from "./match.ts";

export const MAX_LIVES = 3;
/** Oggetti deposti prima di passare al livello successivo. */
const LEVEL_LENGTH = 15;
/** Durata di una caduta, in tick: al primo livello quella dell'originale, poi un tick in meno a ogni livello. */
const FASTEST_FALL = 10;
/** Sotto questa durata una gallina potrebbe deporre di nuovo prima di aver finito l'animazione. */
const QUICK_FALL = 14;
/** Uova di fila per aumentare il moltiplicatore. */
export const COMBO_STEP = 10;
export const MAX_MULTIPLIER = 5;
/** Tick fra l'ultima vita persa e la fine: si deve vedere che cosa è successo. */
const FAREWELL = 25;

/**
 * La modalità senza limite di tempo, che nell'originale non c'è. Le probabilità, i punti e la zona di presa
 * sono quelli della partita classica, ma tutto cade sempre più in fretta. Un uovo rotto o un escremento
 * nel cesto costano una vita, e l'uovo d'oro ne restituisce una.
 */
export class EndlessMatch extends Match {
  override readonly mode = "endless";
  lives = MAX_LIVES;
  /** Uova prese di fila. */
  combo = 0;
  bestCombo = 0;
  private laid = 0;
  private farewell = FAREWELL;

  get level(): number { return 1 + Math.floor(Math.max(0, this.laid - 1) / LEVEL_LENGTH); }
  get multiplier(): number { return Math.min(MAX_MULTIPLIER, 1 + Math.floor(this.combo / COMBO_STEP)); }
  override get pace(): number { return FALL_FRAMES / this.fallTicks; }
  override get henStep(): number { return this.fallTicks < QUICK_FALL ? 2 : 1; }

  protected override get ended(): boolean { return this.lives === 0; }
  /** Il primo fotogramma appare subito, e la presa si valuta nel tick dopo l'ultimo. */
  protected override get fallStep(): number { return (FALL_FRAMES - 1) / (this.fallTicks - 1); }
  private get fallTicks(): number { return Math.max(FASTEST_FALL, FALL_FRAMES + 1 - this.level); }

  protected override award(kind: Kind): number {
    if (kind === "dropping") {
      this.loseLife();
      return POINTS.dropping;
    }
    if (kind === "gold") this.lives = Math.min(MAX_LIVES, this.lives + 1);
    // L'uovo che completa la serie vale ancora il moltiplicatore di prima.
    const points = POINTS[kind] * this.multiplier;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    return points;
  }

  protected override broke(): void {
    this.loseLife();
  }

  protected override lay(events: MatchEvent[]): void {
    if (this.ended && this.farewell > 0) {
      this.farewell--;
      this.falling = undefined;
      return;
    }
    if (!this.ended) this.laid++;
    super.lay(events);
  }

  /** Qui il tempo non conta. */
  protected override readClock(): void {}

  private loseLife(): void {
    this.lives--;
    this.combo = 0;
  }
}

export function newMatch(mode: Mode, luck: Luck = realLuck, startClock = 0): Match {
  return mode === "endless" ? new EndlessMatch(luck, startClock) : new Match(luck, startClock);
}
