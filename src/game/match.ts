/**
 * Le regole di EGGchase, tradotte dagli script e dalla timeline dell'originale.
 * Un tick è un fotogramma dell'originale. Il tick 0 è il clic su START.
 */
export const TICK_MS = 40;
const FIRST_PLAY_TICK = 99;
const MATCH_MS = 60_000;

export const FALL_FRAMES = 20;
const POPUP_FRAMES = 50;
const HEN_FRAMES = 14;

/** Limiti della presa: scarto del mouse dall'oggetto, estremi inclusi. */
const CATCH_LEFT = -32;
const CATCH_RIGHT = 18;
const POPUP_OFFSET = 35;
/** Dove l'originale parcheggia ciò che non si deve vedere. */
export const OFFSTAGE = -1000;

export type Kind = "normal" | "silver" | "gold" | "dropping";
export const POINTS: Readonly<Record<Kind, number>> = { normal: 1, silver: 5, gold: 10, dropping: -10 };
export const HENS_X = [133, 267, 400, 533, 666] as const;
export const HEN_SOUNDS = 9;

export type PopupName = "one1" | "one2" | "one3" | "five" | "ten" | "minus";
export type StainName = "egg1" | "egg2" | "dropping";
export interface Clip { x: number; frame: number }
/** Indicatore dei punti appena fatti. */
export interface Popup extends Clip { points: number }
/** `classic` è la partita dell'originale, da 60 secondi; `endless` sta in `endless.ts`. */
export type Mode = "classic" | "endless";
export type MatchEvent = { type: "cluck"; sound: number } | { type: "caught" | "missed"; kind: Kind } | { type: "silence" } | { type: "over" };

/** Fonte del caso, sostituibile nei test. */
export interface Luck {
  /** Intero da 0 a n - 1. */
  integer(n: number): number;
  /** Numero da 0 incluso a 1 escluso. */
  fraction(): number;
}
export const realLuck: Luck = { integer: (n) => Math.floor(Math.random() * n), fraction: () => Math.random() };

export const POPUP_POINTS: Readonly<Record<PopupName, number>> = { one1: 1, one2: 1, one3: 1, five: 5, ten: 10, minus: -10 };
const hiddenPopup = (name: PopupName): Popup => ({ x: OFFSTAGE, frame: 0, points: POPUP_POINTS[name] });

/** La partita dell'originale. Le altre modalità cambiano solo i metodi protetti. */
export class Match {
  readonly mode: Mode = "classic";
  tick = 0;
  phase: "countdown" | "playing" | "over" = "countdown";
  /** Posizione del cesto, cioè l'ultima letta dal mouse. */
  basketX = 0;
  secondsLeft = 60;
  score = 0;
  missed = 0;
  readonly caught: Record<Kind, number> = { normal: 0, silver: 0, gold: 0, dropping: 0 };
  /** Oggetto in caduta: sullo schermo fino al penultimo fotogramma, poi si valuta la presa. `step` sono i fotogrammi a ogni tick. */
  falling: (Clip & { kind: Kind; step: number }) | undefined;
  /** 1 = ferma; da 2 a 14 = depone. */
  readonly hens: number[] = HENS_X.map(() => 1);
  /** Ultimo punto in cui ogni tipo di macchia è caduto: ne esiste una per tipo. */
  readonly stains: Record<StainName, number> = { egg1: OFFSTAGE, egg2: OFFSTAGE, dropping: OFFSTAGE };
  readonly popups: Record<PopupName, Popup> = {
    one1: hiddenPopup("one1"), one2: hiddenPopup("one2"), one3: hiddenPopup("one3"),
    five: hiddenPopup("five"), ten: hiddenPopup("ten"), minus: hiddenPopup("minus"),
  };

  private readonly busy = { one1: false, one2: false, one3: false };
  private readonly luck: Luck;
  private readonly startClock: number;
  private startSecond = 0;

  /**
   * @param startClock millisecondi trascorsi dall'avvio del gioco al clic su START. Il tempo si conta
   * in secondi interi di questo orologio, quindi la durata esatta varia di una frazione di secondo.
   */
  constructor(luck: Luck = realLuck, startClock = 0) {
    this.luck = luck;
    this.startClock = startClock;
  }

  /** Avanza di un fotogramma. mouseX è la posizione del mouse, in pixel dell'originale, all'inizio del tick. */
  step(mouseX: number): MatchEvent[] {
    this.tick++;
    const events: MatchEvent[] = [];
    if (this.phase === "countdown") {
      if (this.tick === FIRST_PLAY_TICK) this.begin();
    } else {
      // L'ordine conta: prima le animazioni, poi la presa, infine mouse e tempo, che valgono dal tick dopo.
      const landed = this.falling?.frame === FALL_FRAMES;
      this.animate(events);
      if (this.phase === "playing" && (landed || !this.falling)) {
        if (this.falling) events.push(this.judge(this.falling));
        this.lay(events);
      }
    }
    if (this.phase !== "over") this.basketX = Math.round(mouseX);
    if (this.phase === "playing") this.readClock();
    return events;
  }

  /** Quante volte più veloce dell'originale cade ciò che depongono le galline. */
  get pace(): number { return 1; }
  /** Fotogrammi di cui avanza a ogni tick una gallina che depone. */
  get henStep(): number { return 1; }
  /** Vero quando la partita finisce invece di deporre ancora. */
  protected get ended(): boolean { return this.secondsLeft === 0; }
  /** Fotogrammi di cui avanza a ogni tick il prossimo oggetto. */
  protected get fallStep(): number { return 1; }
  /** Ciò che è finito nel cesto: restituisce i punti che vale. */
  protected award(kind: Kind): number { return POINTS[kind]; }
  /** Un uovo si è rotto. */
  protected broke(): void {}

  private get clock(): number { return this.startClock + this.tick * TICK_MS; }

  private begin(): void {
    this.phase = "playing";
    this.startSecond = Math.floor(this.clock / 1000) + 1;
    // Nell'originale gli indicatori partono tutti insieme, fuori dallo schermo.
    for (const name of Object.keys(this.popups) as PopupName[]) this.showPopup(name, OFFSTAGE, POPUP_POINTS[name]);
  }

  protected readClock(): void {
    this.secondsLeft = Math.max(0, Math.floor((MATCH_MS - this.clock) / 1000) + this.startSecond);
  }

  private animate(events: MatchEvent[]): void {
    if (this.falling && this.falling.frame < FALL_FRAMES) {
      const next = this.falling.frame + this.falling.step;
      // I passi non interi si sommano con un errore minimo.
      this.falling.frame = next > FALL_FRAMES - 1e-6 ? FALL_FRAMES : next;
    }
    this.hens.forEach((frame, i) => {
      if (frame === 1) return;
      this.hens[i] = frame === HEN_FRAMES ? 1 : Math.min(HEN_FRAMES, frame + this.henStep);
      // A passo doppio il verso verrebbe troncato: lo ferma comunque quello dopo.
      if (frame === HEN_FRAMES && this.henStep === 1) events.push({ type: "silence" });
    });
    for (const [name, popup] of Object.entries(this.popups) as [PopupName, Popup][]) {
      if (popup.frame === POPUP_FRAMES) continue;
      popup.frame++;
      if (popup.frame < POPUP_FRAMES) continue;
      const target = markerOf(name);
      this.popups[target].x = OFFSTAGE;
      this.busy[target] = false;
    }
  }

  private showPopup(name: PopupName, x: number, points: number): void {
    this.popups[name] = { x, frame: 1, points };
    this.busy[markerOf(name)] = true;
  }

  private judge({ kind, x }: { kind: Kind; x: number }): MatchEvent {
    if (this.basketX >= x + CATCH_LEFT && this.basketX <= x + CATCH_RIGHT) {
      this.caught[kind]++;
      const points = this.award(kind);
      this.score += points;
      this.showPopup(this.popupFor(kind), this.basketX + POPUP_OFFSET, points);
      return { type: "caught", kind };
    }
    if (kind === "dropping") {
      this.stains.dropping = x;
    } else {
      this.missed++;
      this.stains[this.luck.fraction() > 0.5 ? "egg1" : "egg2"] = x;
      this.broke();
    }
    return { type: "missed", kind };
  }

  private popupFor(kind: Kind): PopupName {
    if (kind === "silver") return "five";
    if (kind === "gold") return "ten";
    if (kind === "dropping") return "minus";
    return !this.busy.one1 ? "one1" : !this.busy.one2 ? "one2" : "one3";
  }

  protected lay(events: MatchEvent[]): void {
    if (this.ended) {
      this.phase = "over";
      this.falling = undefined;
      events.push({ type: "over" });
      return;
    }
    const place = this.luck.integer(800);
    const hen = place <= 199 ? 0 : place <= 333 ? 1 : place <= 466 ? 2 : place <= 599 ? 3 : 4;
    this.hens[hen] = 2;
    events.push({ type: "cluck", sound: this.luck.integer(HEN_SOUNDS) + 1 });

    const roll = this.luck.integer(100);
    const kind = roll >= 95 ? "gold" : roll >= 80 ? "silver" : roll >= 60 ? "dropping" : "normal";
    this.falling = { kind, x: HENS_X[hen]!, frame: 1, step: this.fallStep };
  }
}

/**
 * Le tre animazioni +5, +10 e −10 sono copie della prima animazione +1 e ne usano ancora il segnaposto:
 * la occupano quando partono e la nascondono quando finiscono. È un difetto dell'originale, conservato.
 */
function markerOf(name: PopupName): "one1" | "one2" | "one3" {
  return name === "one2" || name === "one3" ? name : "one1";
}
