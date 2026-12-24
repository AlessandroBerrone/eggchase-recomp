/** Dopo un Esc il browser rifiuta per poco più di un secondo di bloccare di nuovo il mouse: si riprova per due. */
const RETRY_MS = 250;
const RETRIES = 8;

/**
 * Tiene il mouse dentro il gioco: senza, il puntatore nascosto può finire su un altro schermo e un clic lì mette in pausa.
 * Dove il browser non lo permette, il gioco segue il puntatore come sempre.
 */
export class MouseLock {
  private readonly target: HTMLElement;
  private readonly wanted: () => boolean;
  private readonly changed: (byUser: boolean) => void;
  private retries = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** `changed` arriva a ogni blocco e rilascio: `byUser` se a liberare il mouse è stato il browser, di solito con Esc. */
  constructor(target: HTMLElement, wanted: () => boolean, changed: (byUser: boolean) => void) {
    this.target = target;
    this.wanted = wanted;
    this.changed = changed;
    const page = target.ownerDocument;
    page.addEventListener("pointerlockchange", () => {
      if (this.active) {
        clearTimeout(this.timer);
        // Il permesso può arrivare quando la partita è già in pausa o finita.
        if (!this.wanted()) page.exitPointerLock();
      }
      this.changed(!this.active && this.wanted());
    });
    page.addEventListener("pointerlockerror", () => {
      if (this.retries-- > 0) this.timer = setTimeout(() => this.request(), RETRY_MS);
    });
  }

  get active(): boolean {
    return this.target.ownerDocument.pointerLockElement === this.target;
  }

  /** Va chiamata quando può cambiare ciò che serve. Per bloccare il mouse il browser vuole un clic o un tasto recente. */
  update(): void {
    clearTimeout(this.timer);
    this.retries = RETRIES;
    if (this.wanted()) this.request();
    else if (this.active) this.target.ownerDocument.exitPointerLock();
  }

  private request(): void {
    if (this.active || !this.wanted()) return;
    // Sui telefoni manca. Dove dà una promessa, l'errore arriva anche come evento, gestito sopra.
    const request = this.target.requestPointerLock?.() as Promise<void> | undefined;
    request?.catch(() => {});
  }
}
