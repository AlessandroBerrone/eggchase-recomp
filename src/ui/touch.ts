/** Come il dito muove il cesto: `classic` lo porta sotto il dito, `relative` lo sposta di quanto si sposta il dito. */
export const CONTROLS = ["relative", "classic"] as const;
export type Control = (typeof CONTROLS)[number];

/** Misura gli spostamenti delle dita, dal punto in cui ognuna ha toccato lo schermo. */
export class Drag {
  /** Ultima posizione di ogni dito, nell'ordine in cui hanno toccato. */
  private readonly fingers = new Map<number, number>();

  press(id: number, x: number): void {
    this.fingers.delete(id);
    this.fingers.set(id, x);
  }

  /** Di quanto spostare il cesto. Conta solo l'ultimo dito appoggiato: due insieme lo sposterebbero del doppio. */
  move(id: number, x: number): number {
    const before = this.fingers.get(id);
    if (before === undefined) return 0;
    this.fingers.set(id, x);
    return id === [...this.fingers.keys()].at(-1) ? x - before : 0;
  }

  release(id: number): void {
    this.fingers.delete(id);
  }

  clear(): void {
    this.fingers.clear();
  }
}
