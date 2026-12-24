import type { Match } from "../game/match.ts";
import { livesTexts } from "./english.ts";
import type { Language } from "../ui/language.ts";
import type { Library } from "./library.ts";
import { Renderer, type Box } from "./renderer.ts";
import { drawRing } from "./ring.ts";
import { BUTTONS, creditsStage, highscoreStage, matchStage, titleStage, type Stage } from "./stage.ts";
import { SpriteCache } from "./remaster/draw.ts";
import { BASKET_REACH, HEIGHT, WIDTH } from "./viewport.ts";

export type Screen = "title" | "match" | "form" | "highscores" | "credits";

/** Tutto ciò che serve a disegnare un istante, in qualsiasi stile. */
export interface View {
  /** La parte visibile, in pixel dell'originale: più grande del quadro di 800 × 600 se lo schermo ha un'altra forma. */
  area: Box;
  screen: Screen;
  match: Match;
  showCursor: boolean;
  language: Language;
  /** Pulsante sotto il puntatore. */
  pointed?: { button: number; state: "over" | "down" } | undefined;
  /** Si gioca con il gamepad: il pulsante scelto va segnato bene, perché non c'è un puntatore a indicarlo. */
  usingPad?: boolean;
  /** Puntatore, in pixel dell'originale. */
  mouseX: number;
  mouseY: number;
  /** Orologio delle animazioni di contorno, in millisecondi. */
  time: number;
  /** Quanto manca al prossimo fotogramma del gioco: da 0, appena scattato, a 1. */
  progress: number;
}

/** Uno stile grafico. Il contesto deve già avere scala e posizione del quadro dell'originale. */
export interface Look {
  /** Vero se in questa schermata si muove da solo, e va ridisegnato a ogni aggiornamento dello schermo. */
  animates(screen: Screen): boolean;
  draw(context: CanvasRenderingContext2D, view: View): void;
  /** Numero del pulsante sotto un punto: gli stessi numeri dell'originale, vedi `BUTTONS`. */
  buttonAt(context: CanvasRenderingContext2D, view: View, x: number, y: number): number | undefined;
}

/** Paesaggio, barra dei punti e filo dei vari fotogrammi: ciò che continua oltre i bordi del quadro. */
const SCENERY = [11, 15, 17, 38, 64, 74, 125];
const SKY = 11;
/** La cornice piena attorno al quadro: serviva solo a coprire ciò che esce. */
const FRAME = 35;
/** Altezza della striscia in fondo al quadro che si ripete sotto, negli schermi in verticale. */
const STRIP = 80;

/** Una parte del fotogramma principale, per profondità. Quelle ferme si conservano già disegnate, dall'altezza `top` in giù. */
interface Slice { depths: readonly [number, number]; top?: number; text?: boolean }
/** Durante la partita: paesaggio, contatori, poi tutto ciò che si muove. */
const PLAY_SLICES: readonly Slice[] = [{ depths: [0, 11], top: 0 }, { depths: [11, 22], top: 500, text: true }, { depths: [22, Infinity] }];
/** Conto alla rovescia: le cifre stanno fra il cielo e il prato. */
const COUNTDOWN_SLICES: readonly Slice[] = [{ depths: [0, 7], top: 0 }, { depths: [7, 11] }, { depths: [11, 26], top: 370, text: true }, { depths: [26, Infinity] }];
/** Nell'ultimo fotogramma del conto gli elementi sono già disposti come in partita. */
const COUNTDOWN_END = 101;

/** La grafica del 2001, disegnata dalle risorse estratte. Oltre i bordi il paesaggio continua allo specchio. */
export class OriginalLook implements Look {
  private readonly renderer: Renderer;
  private readonly cache = new SpriteCache();
  private readonly sheets = new Map<string, HTMLCanvasElement>();
  private sheetScale = 0;

  constructor(library: Library) {
    this.renderer = new Renderer(library);
  }

  /** Le altre schermate del 2001 sono ferme. */
  animates(screen: Screen): boolean {
    return screen === "match";
  }

  draw(context: CanvasRenderingContext2D, view: View): void {
    const stage = this.stage(view);
    const { area } = view;
    if (view.screen !== "match" || view.match.tick === 0) {
      this.surround(context, stage, area);
      this.renderer.draw(context, stage);
      // Nel 2001 START non cambia sotto il puntatore; i pulsanti delle altre schermate si sottolineano da soli.
      if (view.usingPad && view.pointed?.button === BUTTONS.start) drawRing(context, this.renderer.boxOf(BUTTONS.start, stage.frame), 0);
      return;
    }
    this.cache.use(context.getTransform().a, area);
    const countdown = stage.frame < COUNTDOWN_END;
    (countdown ? COUNTDOWN_SLICES : PLAY_SLICES).forEach(({ depths, top, text }, i) => {
      if (top === undefined) {
        this.renderer.draw(context, { ...stage, depths });
        return;
      }
      const key = `${countdown}${text ? JSON.stringify([stage.text, stage.english, stage.texts]) : ""}`;
      const rect = i === 0 ? area : { x: 0, y: top, width: WIDTH, height: HEIGHT - top };
      this.cache.drawLatest(context, `slice-${i}`, key, rect, (g) => {
        if (i === 0) this.surround(g, stage, area);
        this.renderer.draw(g, { ...stage, tween: undefined, depths });
      });
    });
  }

  private surround(g: CanvasRenderingContext2D, stage: Stage, { x, y, height }: Box): void {
    const { a: scale } = g.getTransform();
    if (scale !== this.sheetScale) this.sheets.clear();
    this.sheetScale = scale;
    // I bordi sfumati restano fuori, e le copie passano un po' sotto il quadro: così la giunta non si vede.
    const under = 2 / scale;
    if (x < 0) {
      const sheet = this.sheet(stage, SCENERY);
      for (const edge of [under, WIDTH - under]) {
        g.save();
        g.translate(edge * 2, 0);
        g.scale(-1, 1);
        g.drawImage(sheet, 2, 0, sheet.width - 4, sheet.height, under, 0, WIDTH - 2 * under, HEIGHT);
        g.restore();
      }
    }
    if (y < 0) {
      const sky = this.sheet(titleStage(), [SKY]);
      const tall = HEIGHT - 2 * under;
      for (let i = 0; i * tall < -y; i++) {
        g.save();
        // Una copia allo specchio e una dritta, a turno.
        g.translate(0, i % 2 ? under - (i + 1) * tall : under - i * tall);
        g.scale(1, i % 2 ? 1 : -1);
        g.drawImage(sky, 0, 2, sky.width, sky.height - 4, 0, 0, WIDTH, tall + 1);
        g.restore();
      }
    }
    const below = y + height - HEIGHT;
    if (below > 0) {
      // Erba, o il blu della barra: l'ultima striscia, allo specchio e dritta a turno.
      const sheet = this.sheet(stage, SCENERY);
      const strip = STRIP * scale;
      for (let i = 0; i * STRIP < below; i++) {
        g.save();
        g.translate(0, HEIGHT - under + (i + (i % 2 ? 0 : 1)) * STRIP);
        g.scale(1, i % 2 ? 1 : -1);
        g.drawImage(sheet, 0, sheet.height - 2 - strip, sheet.width, strip, 0, 0, WIDTH, STRIP + under);
        g.restore();
      }
    }
  }

  /** Il paesaggio da solo, disegnato una volta per tipo di fotogramma. */
  private sheet({ frame }: Stage, only: readonly number[]): HTMLCanvasElement {
    const shown = this.renderer.shown(frame, only);
    const key = shown.join();
    let sheet = this.sheets.get(key);
    if (!sheet) {
      sheet = document.createElement("canvas");
      sheet.width = Math.round(WIDTH * this.sheetScale);
      sheet.height = Math.round(HEIGHT * this.sheetScale);
      const context = sheet.getContext("2d")!;
      context.scale(this.sheetScale, this.sheetScale);
      this.renderer.draw(context, { frame, clips: {}, unnamed: {}, text: {}, only: shown });
      this.sheets.set(key, sheet);
    }
    return sheet;
  }

  buttonAt(context: CanvasRenderingContext2D, view: View, x: number, y: number): number | undefined {
    return this.renderer.buttonAt(context, this.stage(view), x, y);
  }

  private stage(view: View): Stage {
    return {
      hidden: [FRAME], ...this.screen(view), pointed: view.pointed, english: view.language === "en",
      texts: view.match.mode === "endless" ? livesTexts(view.language === "en") : undefined,
    };
  }

  private screen({ screen, match, showCursor, mouseX, progress, area }: View): Stage {
    switch (screen) {
      case "title": return titleStage(showCursor);
      case "highscores": return highscoreStage();
      case "credits": return creditsStage();
      case "match": {
        if (match.tick === 0) return titleStage(showCursor);
        // Sugli schermi larghi il cesto si ferma prima dei bordi del quadro, dove verrebbe tagliato.
        const [min, max] = area.x < 0 ? BASKET_REACH : [-Infinity, Infinity];
        return matchStage(match, { mouseX: Math.max(min, Math.min(max, mouseX)), progress });
      }
      default: return matchStage(match);
    }
  }
}
