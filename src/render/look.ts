import type { Match } from "../game/match.ts";
import type { Language } from "../ui/language.ts";
import type { Library } from "./library.ts";
import { Renderer } from "./renderer.ts";
import { creditsStage, highscoreStage, matchStage, titleStage, type Stage } from "./stage.ts";

export type Screen = "title" | "match" | "form" | "highscores" | "credits";

/** Tutto ciò che serve a disegnare un istante, in qualsiasi stile. */
export interface View {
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

/** Uno stile grafico. Il contesto deve già avere la scala da pixel dell'originale a pixel del canvas. */
export interface Look {
  /** Vero se si muove anche fra un fotogramma del gioco e l'altro. */
  readonly animated: boolean;
  draw(context: CanvasRenderingContext2D, view: View): void;
  /** Numero del pulsante sotto un punto: gli stessi numeri dell'originale, vedi `BUTTONS`. */
  buttonAt(context: CanvasRenderingContext2D, view: View, x: number, y: number): number | undefined;
}

/** La grafica del 2001, disegnata dalle risorse estratte. */
export class OriginalLook implements Look {
  readonly animated = false;
  private readonly renderer: Renderer;

  constructor(library: Library) {
    this.renderer = new Renderer(library);
  }

  draw(context: CanvasRenderingContext2D, view: View): void {
    this.renderer.draw(context, this.stage(view));
  }

  buttonAt(context: CanvasRenderingContext2D, view: View, x: number, y: number): number | undefined {
    return this.renderer.buttonAt(context, this.stage(view), x, y);
  }

  private stage(view: View): Stage {
    return { ...this.screen(view), pointed: view.pointed, english: view.language === "en" };
  }

  private screen({ screen, match, showCursor }: View): Stage {
    switch (screen) {
      case "title": return titleStage(showCursor);
      case "highscores": return highscoreStage();
      case "credits": return creditsStage();
      default: return matchStage(match);
    }
  }
}
