const COUNT_MS = 500;
const COUNTS = 3;

export type PauseChoice = "resume" | "restart" | "quit";

/** Il menu di pausa. È un <dialog>: Esc, il tasto Indietro del telefono e il fuoco li gestisce il browser. */
export class PauseMenu {
  private readonly dialog = document.querySelector<HTMLDialogElement>("#pause")!;

  constructor(choose: (choice: PauseChoice) => void) {
    this.dialog.addEventListener("close", () => {
      const choice = this.dialog.returnValue;
      this.dialog.returnValue = "";
      // Chiuso senza scegliere, per esempio con Esc: si riprende.
      choose(choice === "restart" || choice === "quit" ? choice : "resume");
    });
  }

  get open(): boolean {
    return this.dialog.open;
  }

  show(): void {
    this.dialog.showModal();
  }

  close(): void {
    this.dialog.close();
  }
}

/** Il breve 3, 2, 1 dopo la pausa: dà il tempo di riportare il puntatore sul cesto. */
export class ResumeCount {
  private readonly text = document.querySelector<HTMLElement>("#resuming")!;
  private left = 0;

  get running(): boolean {
    return this.left > 0;
  }

  start(): void {
    this.left = COUNT_MS * COUNTS;
    this.show();
  }

  stop(): void {
    this.left = 0;
    this.show();
  }

  advance(elapsed: number): void {
    this.left = Math.max(0, this.left - elapsed);
    this.show();
  }

  private show(): void {
    this.text.hidden = !this.running;
    this.text.textContent = String(Math.ceil(this.left / COUNT_MS));
  }
}
