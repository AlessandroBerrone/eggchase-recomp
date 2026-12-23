import type { Match } from "../game/match.ts";
import type { Language } from "../ui/language.ts";
import type { Library } from "./library.ts";
import { Renderer, type Box } from "./renderer.ts";
import { creditsStage, highscoreStage, matchStage, titleStage, type Stage } from "./stage.ts";
import { HEIGHT, WIDTH } from "./viewport.ts";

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
/** Sugli schermi larghi il cesto si ferma prima dei bordi del quadro, dove verrebbe tagliato. */
const BASKET_REACH = [36, 745] as const;

/** La grafica del 2001, disegnata dalle risorse estratte. Oltre i bordi il paesaggio continua allo specchio. */
export class OriginalLook implements Look {
  private readonly renderer: Renderer;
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
    this.surround(context, stage, view.area);
    this.renderer.draw(context, stage);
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
    return { hidden: [FRAME], ...this.screen(view), pointed: view.pointed, english: view.language === "en" };
  }

  private screen({ screen, match, showCursor, mouseX, progress, area }: View): Stage {
    switch (screen) {
      case "title": return titleStage(showCursor);
      case "highscores": return highscoreStage();
      case "credits": return creditsStage();
      case "match": {
        if (match.tick === 0) return titleStage(showCursor);
        const [min, max] = area.x < 0 ? BASKET_REACH : [-Infinity, Infinity];
        return matchStage(match, { mouseX: Math.max(min, Math.min(max, mouseX)), progress });
      }
      default: return matchStage(match);
    }
  }
}
