const WINDOW = 40;
const STEP = 0.8;
const MIN_FACTOR = 0.5;
/** Oltre, non è un fotogramma lento ma un'interruzione. */
const HICCUP_MS = 100;
/** Sotto i 50 fotogrammi al secondo si interviene comunque. */
const SLOW_MS = 20;

/**
 * Se il dispositivo non riesce a seguire il proprio schermo, abbassa la risoluzione poco alla volta.
 * Se abbassarla non aiuta, per esempio con il risparmio energetico, la riporta com'era e non ci riprova.
 */
export class Quality {
  /** Da moltiplicare per i pixel dello schermo. */
  factor = 1;
  private readonly intervals: number[] = [];
  /** L'intervallo tipico più breve visto finora: di solito è quello dello schermo. */
  private best = Infinity;
  /** L'intervallo di prima dell'ultima riduzione, da migliorare. */
  private before: number | undefined;
  private settling = false;
  private done = false;

  /** Da chiamare a ogni fotogramma mostrato; vero se `factor` è cambiato. */
  sample(interval: number): boolean {
    if (this.done || interval <= 0 || interval > HICCUP_MS) return false;
    this.intervals.push(interval);
    if (this.intervals.length < WINDOW) return false;
    const mean = this.intervals.reduce((sum, value) => sum + value, 0) / WINDOW;
    this.intervals.length = 0;
    // Subito dopo un cambio si ridisegna tutto: quella misura non vale.
    if (this.settling) {
      this.settling = false;
      return false;
    }
    if (this.before !== undefined && mean > this.before * 0.93) {
      this.factor /= STEP;
      this.done = true;
      return true;
    }
    this.before = undefined;
    this.best = Math.min(this.best, mean);
    if ((mean <= this.best * 1.3 && mean <= SLOW_MS) || this.factor * STEP < MIN_FACTOR) return false;
    this.before = mean;
    this.factor *= STEP;
    this.settling = true;
    return true;
  }
}
