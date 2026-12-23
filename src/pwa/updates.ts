/** Per chi lascia il gioco aperto a lungo: il browser da solo controlla soltanto all'apertura. */
const CHECK_MS = 60 * 60 * 1000;

/** Passa alla versione nuova del gioco appena è scaricata, ma solo quando non si interrompe niente. */
export class Updates {
  private readonly idle: () => boolean;
  private registration: ServiceWorkerRegistration | undefined;
  /** La versione già scaricata che aspetta il via. */
  private ready = false;
  /** La versione nuova è attiva, ma questa pagina è ancora quella vecchia. */
  private stale = false;

  constructor(idle: () => boolean) {
    this.idle = idle;
  }

  async watch(url: string): Promise<void> {
    const { serviceWorker } = navigator;
    let controlled = serviceWorker.controller !== null;
    serviceWorker.addEventListener("controllerchange", () => {
      // Alla prima visita la pagina è già quella giusta.
      this.stale = controlled;
      controlled = true;
      this.apply();
    });
    const registration = this.registration = await serviceWorker.register(url);
    this.ready = registration.waiting !== null;
    this.follow(registration.installing);
    registration.addEventListener("updatefound", () => this.follow(registration.installing));
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) this.check();
      this.apply();
    });
    setInterval(() => this.check(), CHECK_MS);
    this.apply();
  }

  /** Va chiamata spesso: non fa niente finché non c'è una versione nuova e il momento è buono. */
  apply(): void {
    if (!(this.ready || this.stale) || !this.idle()) return;
    if (this.stale) window.location.reload();
    else this.registration?.waiting?.postMessage("activate");
    this.ready = this.stale = false;
  }

  private follow(worker: ServiceWorker | null): void {
    worker?.addEventListener("statechange", () => {
      if (worker.state !== "installed") return;
      this.ready = true;
      this.apply();
    });
  }

  private check(): void {
    // Senza rete fallisce, e non c'è niente da segnalare: si riprova la volta dopo.
    this.registration?.update().catch(() => {});
  }
}
