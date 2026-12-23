import { HENS_X, OFFSTAGE, type Kind, type Match, type PopupName, type StainName } from "../../game/match.ts";
import type { Look, View } from "../look.ts";
import { BUTTONS } from "../stage.ts";
import { HEIGHT, WIDTH } from "../viewport.ts";
import { clamp, SpriteCache, type Context, type Rect } from "./draw.ts";
import { blinkAt, fallHeight, layingAt, popIn } from "./motion.ts";
import { CREDITS_TITLE, SCENE_TEXTS } from "./texts.ts";

/** Da dove a dove si disegna il paesaggio ai lati del quadro: basta per lo schermo più largo ammesso. */
export const LAND_LEFT = -720;
export const LAND_RIGHT = 1520;
/** Fin dove scende il prato negli schermi in verticale. */
export const LAND_BOTTOM = 4000;
export const WIRE_Y = 127;
/** Bordo superiore della barra dei punti. */
export const BAR_Y = 510;
/** Il cesto si disegna al centro della zona di presa delle regole, così ciò che ci cade dentro è davvero preso. */
const BASKET_OFFSET = 5;
const BASKET_Y = 471;
const POPUP_OFFSET = -30;
const FIRST_COUNT_TICKS = 25;
const LOW_TIME = 10;
const NARROW = 950;
/** In che punto dell'originale è il centro di ciò che cade, rispetto alla posizione delle regole. */
const FALLING_OFFSET = -2;
const STAIN_Y = 482;

export type ButtonState = "up" | "over" | "down";
export type ButtonKind = "start" | "link";
/** `laying` e `blink` vanno da 0 a 1; `lookX` e `lookY` indicano dove guarda, da -1 a 1. */
export interface HenPose { laying: number; blink: number; lookX: number; lookY: number }
export interface Counters { score: string; time: string; low: boolean; labels: { score: string; time: string }; caught: readonly { item: Kind | "missed"; count: number }[] }

/** Un livello dello sfondo, che riempie `area`, la parte visibile. Quelli con un nome non si muovono: si disegnano una volta sola. */
export interface Layer { still?: string; draw(g: Context, time: number, area: Rect, cache: SpriteCache): void }

/** Come uno stile disegna ogni elemento. Le funzioni con un oggetto lo disegnano centrato nell'origine. */
export interface Style {
  readonly layers: readonly Layer[];
  /** Colore dei testi sopra i pannelli. */
  readonly ink: string;
  font(size: number): string;
  wire(g: Context, area: Rect): void;
  hen(g: Context, cache: SpriteCache, index: number, pose: HenPose): void;
  /** `speed` va da 0 a 1 durante la caduta. */
  falling(g: Context, cache: SpriteCache, kind: Kind, speed: number, time: number): void;
  stain(g: Context, cache: SpriteCache, name: StainName): void;
  basketBack(g: Context, cache: SpriteCache, eggs: readonly Exclude<Kind, "dropping">[]): void;
  basketFront(g: Context, cache: SpriteCache): void;
  foreground(g: Context, time: number, area: Rect, cache: SpriteCache): void;
  popup(g: Context, points: number): void;
  countdown(g: Context, text: string): void;
  bar(g: Context, cache: SpriteCache, counters: Counters, area: Rect): void;
  logo(g: Context, text: string): void;
  heading(g: Context, text: string): void;
  panel(g: Context, rect: Rect): void;
  button(g: Context, rect: Rect, text: string, kind: ButtonKind, state: ButtonState): void;
  checkbox(g: Context, x: number, y: number, checked: boolean, over: boolean): void;
  field(g: Context, rect: Rect): void;
  send(g: Context, x: number, y: number): void;
}

const POPUP_POINTS: Readonly<Record<PopupName, number>> = { one1: 1, one2: 1, one3: 1, five: 5, ten: 10, minus: -10 };
const POPUP_FRAMES = 50;

const START: Rect = { x: 300, y: 356, width: 200, height: 56 };
const CURSOR: Rect = { x: 260, y: 318, width: 280, height: 30 };
const MAIL: Rect = { x: 96, y: 480, width: 130, height: 42 };
const WEBSITE: Rect = { x: 246, y: 480, width: 230, height: 42 };
const CLOSE: Rect = { x: 496, y: 480, width: 208, height: 42 };
const CREDITS: Rect = { x: 47, y: 45, width: 706, height: 510 };

const inside = ({ x, y, width, height }: Rect, px: number, py: number) => px >= x && px <= x + width && py >= y && py <= y + height;

/** Le schermate ridisegnate: decide che cosa sta dove, e lascia allo stile il come. */
export class Remaster implements Look {
  private readonly style: Style;
  private readonly cache = new SpriteCache();
  /** Quando ogni macchia è caduta nel punto in cui si trova. */
  private readonly landed = new Map<StainName, { match: Match; x: number; tick: number }>();

  constructor(style: Style) {
    this.style = style;
  }

  animates(): boolean {
    return true;
  }

  draw(g: Context, view: View): void {
    g.save();
    const { area } = view;
    this.cache.use(g.getTransform().a, area);
    g.imageSmoothingQuality = "high";
    g.beginPath();
    g.rect(area.x, area.y, area.width, area.height);
    g.clip();
    for (const { still, draw } of this.style.layers) {
      if (still) this.cache.draw(g, still, area, (context) => draw(context, 0, area, this.cache));
      else draw(g, view.time, area, this.cache);
    }
    switch (view.screen) {
      case "title": this.title(g, view); break;
      case "match": this.play(g, view); break;
      case "form": this.form(g, view); break;
      case "credits": this.credits(g, view); break;
      case "highscores": break;
    }
    g.restore();
  }

  buttonAt(_: Context, { screen, showCursor }: View, x: number, y: number): number | undefined {
    if (screen === "title") {
      if (inside(START, x, y)) return BUTTONS.start;
      if (inside(CURSOR, x, y)) return showCursor ? BUTTONS.hideCursor : BUTTONS.showCursor;
    } else if (screen === "credits") {
      if (inside(MAIL, x, y)) return BUTTONS.mail;
      if (inside(WEBSITE, x, y)) return BUTTONS.website;
      if (inside(CLOSE, x, y)) return BUTTONS.close;
    }
    return undefined;
  }

  private at(g: Context, x: number, y: number, draw: () => void, scaleX = 1, scaleY = scaleX): void {
    g.save();
    g.translate(x, y);
    if (scaleX !== 1 || scaleY !== 1) g.scale(scaleX, scaleY);
    draw();
    g.restore();
  }

  private write(g: Context, text: string, x: number, y: number, size: number, align: CanvasTextAlign = "center"): void {
    g.font = this.style.font(size);
    g.textAlign = align;
    g.fillStyle = this.style.ink;
    g.fillText(text, x, y);
  }

  private hens(g: Context, view: View, targetX: number, targetY: number): void {
    const { area } = view;
    this.cache.drawLatest(g, "wire", "", { x: area.x, y: WIRE_Y - 6, width: area.width, height: 12 }, (context) => this.style.wire(context, area));
    HENS_X.forEach((x, i) => {
      const [dx, dy] = [targetX - x, targetY - 40];
      const distance = Math.max(60, Math.hypot(dx, dy));
      const laying = view.screen === "match" ? layingAt(view.match.hens[i]!, view.progress) : 0;
      const pose = { laying, blink: blinkAt(view.time, i), lookX: dx / distance, lookY: dy / distance };
      this.at(g, x, 0, () => this.style.hen(g, this.cache, i, pose));
    });
  }

  private title(g: Context, view: View): void {
    const { style } = this;
    const texts = SCENE_TEXTS[view.language];
    this.hens(g, view, view.mouseX, view.mouseY);
    this.at(g, WIDTH / 2, texts.titleY + Math.sin(view.time / 900) * 3, () => this.logo(g, texts.title));
    style.panel(g, { x: 250, y: 306, width: 300, height: 122 });
    const state = this.stateOf(view, BUTTONS.start);
    style.button(g, START, texts.start, "start", state);
    const over = view.pointed?.button === BUTTONS.hideCursor || view.pointed?.button === BUTTONS.showCursor;
    this.write(g, texts.cursor, 388, 339, 15);
    style.checkbox(g, 516, 334, view.showCursor, over);
    // Negli schermi quasi quadrati sotto non c'è posto accanto ai pulsanti della pagina.
    const footerY = view.area.width < NARROW ? 512 : 560;
    style.panel(g, { x: 200, y: footerY, width: 400, height: 28 });
    this.write(g, texts.footer, WIDTH / 2, footerY + 19, 13);
  }

  private logo(g: Context, text: string): void {
    this.cache.draw(g, `logo-${text}`, { x: -350, y: -120, width: 700, height: 250 }, (context) => this.style.logo(context, text));
  }

  private stateOf(view: View, button: number): ButtonState {
    return view.pointed?.button === button ? view.pointed.state : "up";
  }

  private play(g: Context, view: View): void {
    const { style, cache } = this;
    const { match, progress } = view;
    for (const name of ["egg1", "egg2", "dropping"] as const) this.stain(g, view, name);

    const popups = (Object.entries(match.popups) as [PopupName, { x: number; frame: number }][])
      .filter(([, { x, frame }]) => x !== OFFSTAGE && frame < POPUP_FRAMES);
    // Il cesto segue il puntatore a ogni disegno; la presa si decide comunque nel fotogramma del gioco.
    const basketX = view.mouseX + BASKET_OFFSET;
    const age = Math.min(...popups.map(([, { frame }]) => frame - 1 + progress));
    const squash = age < 8 ? Math.sin((age / 8) * Math.PI * 2) * 0.12 * (1 - age / 8) : 0;
    const eggs = (["gold", "silver", "normal"] as const).flatMap((kind) => Array(Math.min(match.caught[kind], 5)).fill(kind));
    const seen = [...new Set(eggs), ...eggs.filter((kind) => kind === "normal").slice(1)].slice(0, 4);
    this.at(g, basketX, BASKET_Y, () => style.basketBack(g, cache, seen), 1 + squash, 1 - squash);

    let [targetX, targetY] = [basketX, BASKET_Y];
    if (match.falling) {
      const { kind, x, frame } = match.falling;
      const frames = clamp(frame - 2 + progress, 0, 19);
      const y = fallHeight(frames);
      [targetX, targetY] = [x, y];
      this.at(g, x + FALLING_OFFSET, y, () => style.falling(g, cache, kind, frames / 19, view.time), popIn(0.35 + frames / 4));
    }
    this.at(g, basketX, BASKET_Y, () => style.basketFront(g, cache), 1 + squash, 1 - squash);
    style.foreground(g, view.time, view.area, this.cache);
    this.hens(g, view, targetX, targetY);

    for (const [name, { x, frame }] of popups) {
      const t = clamp((frame - 1 + progress) / (POPUP_FRAMES - 1));
      g.globalAlpha = Math.min(1, (1 - t) * 1.6);
      this.at(g, x + POPUP_OFFSET + Math.sin(t * 9) * 7, 418 - 90 * t, () => {
        cache.draw(g, `popup-${POPUP_POINTS[name]}`, { x: -70, y: -50, width: 140, height: 90 }, (context) => style.popup(context, POPUP_POINTS[name]));
      }, popIn(t * 8));
      g.globalAlpha = 1;
    }
    this.bar(g, view);
    if (match.phase === "countdown" && match.tick > 0) {
      const [step, t] = [Math.floor((match.tick - 1) / FIRST_COUNT_TICKS), (((match.tick - 1) % FIRST_COUNT_TICKS) + progress) / FIRST_COUNT_TICKS];
      g.globalAlpha = clamp((1 - t) * 1.7);
      this.at(g, WIDTH / 2, 300, () => style.countdown(g, ["3", "2", "1", "GO!"][step]!), popIn(t * 2.5) * (1 + t * 0.5));
      g.globalAlpha = 1;
    }
  }

  private stain(g: Context, view: View, name: StainName): void {
    const { match, progress } = view;
    const x = match.stains[name];
    if (x === OFFSTAGE) return;
    let landed = this.landed.get(name);
    if (landed?.match !== match || landed.x !== x) this.landed.set(name, (landed = { match, x, tick: match.tick }));
    const grown = popIn((match.tick - landed.tick + progress) / 9);
    this.at(g, x + FALLING_OFFSET, STAIN_Y, () => this.style.stain(g, this.cache, name), grown, 0.6 + 0.4 * grown);
  }

  private bar(g: Context, { match, language, area }: View): void {
    const { score, time } = SCENE_TEXTS[language];
    const counters: Counters = {
      score: String(match.score), time: String(match.secondsLeft), low: match.secondsLeft <= LOW_TIME, labels: { score, time },
      caught: [
        { item: "normal", count: match.caught.normal }, { item: "silver", count: match.caught.silver },
        { item: "gold", count: match.caught.gold }, { item: "missed", count: match.missed }, { item: "dropping", count: match.caught.dropping },
      ],
    };
    const top = BAR_Y - 4;
    this.cache.drawLatest(g, "bar", JSON.stringify(counters), { x: area.x, y: top, width: area.width, height: area.y + area.height - top },
      (context) => this.style.bar(context, this.cache, counters, area));
  }

  private form(g: Context, view: View): void {
    const { style } = this;
    const texts = SCENE_TEXTS[view.language];
    style.foreground(g, view.time, view.area, this.cache);
    this.bar(g, view);
    this.at(g, WIDTH / 2, 88, () => style.heading(g, texts.over));
    style.panel(g, { x: 126, y: 149, width: 554, height: 228 });
    // I riquadri coincidono con quelli dell'originale, dove la pagina mette i campi veri.
    style.field(g, { x: 285, y: 176, width: 361, height: 30 });
    style.field(g, { x: 285, y: 230, width: 361, height: 82 });
    this.write(g, texts.name, 270, 198, 20, "right");
    this.write(g, texts.comment, 270, 253, 20, "right");
    style.send(g, 630, 345);
  }

  private credits(g: Context, view: View): void {
    const { style } = this;
    const texts = SCENE_TEXTS[view.language];
    style.panel(g, CREDITS);
    this.at(g, WIDTH / 2, 118, () => this.logo(g, texts.title), 0.62);
    this.write(g, CREDITS_TITLE, WIDTH / 2, 200, 20);
    texts.credits.forEach((line, i) => this.write(g, line, WIDTH / 2, 240 + i * 27, 16));
    for (const [rect, text, button] of [[MAIL, texts.mail, BUTTONS.mail], [WEBSITE, texts.website, BUTTONS.website], [CLOSE, texts.close, BUTTONS.close]] as const) {
      style.button(g, rect, text, "link", this.stateOf(view, button));
    }
  }
}
