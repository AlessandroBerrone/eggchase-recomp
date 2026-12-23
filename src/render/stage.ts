import type { Rgba } from "../extract/reader.ts";
import { HENS_X, OFFSTAGE, type Kind, type Match, type PopupName, type StainName } from "../game/match.ts";

/** Ciò che gli script dell'originale cambiano in una clip: posizione (in pixel), fotogramma, colore. */
export interface ClipState {
  x?: number;
  frame?: number;
  color?: Rgba;
  /** Quanto si è già passati dal fotogramma precedente a questo, da 0 a 1. Se manca, il fotogramma è fermo. */
  tween?: number | undefined;
}

/** Tutto ciò che serve a disegnare un istante: il fotogramma principale e lo stato di clip e testi. */
export interface Stage {
  frame: number;
  /** Come in `ClipState`, per il fotogramma principale. */
  tween?: number | undefined;
  clips: Record<string, ClipState>;
  /** Clip senza nome, indicate dal numero dell'elemento. */
  unnamed: Record<number, ClipState>;
  text: Record<string, string>;
  /** Pulsante sotto il puntatore. */
  pointed?: { button: number; state: "over" | "down" } | undefined;
  /** Elementi del fotogramma principale da non disegnare. */
  hidden?: readonly number[];
  /** Disegna solo questi elementi del fotogramma principale. */
  only?: readonly number[];
  /** Disegna solo gli elementi del fotogramma principale da una profondità, inclusa, a un'altra, esclusa. */
  depths?: readonly [from: number, to: number] | undefined;
  /** Mostra le traduzioni al posto dei testi tedeschi. */
  english?: boolean;
}

const TITLE_FRAME = 1;
const PLAY_FRAME = 102;
export const OVER_FRAME = 105;
const SENT_FRAME = 106;
const CREDITS_FRAME = 107;
const GAME_OVER_TEXT = 119;
/** Casella "mostra il puntatore" della schermata iniziale: fotogramma 2 = spuntata, 3 = vuota. */
const CURSOR_CHECKBOX = 33;
const VERSION = "v1.3b";
const RED: Rgba = [255, 0, 0, 255];
const LOW_TIME = 10;

const POPUP_CLIPS: Record<PopupName, string> = {
  one1: "punkt1", one2: "punkt2", one3: "punkt3", five: "5punkte", ten: "10punkte", minus: "minuspunkte",
};
const FALLING_CLIPS: Record<Kind, string> = {
  normal: "ei_fall", silver: "ei_silber_fall", gold: "ei_gold_fall", dropping: "kacke",
};
const STAIN_CLIPS: Record<StainName, string> = { egg1: "eikaputt1", egg2: "eikaputt2", dropping: "kackeboden" };
/** Ultimo fotogramma della caduta: l'oggetto è già nascosto. */
const LANDED = 20;
const POPUP_END = 50;

/** Pulsanti dell'originale, indicati dal numero dell'elemento. */
export const BUTTONS = { start: 25, hideCursor: 30, showCursor: 32, send: 121, mail: 131, close: 136, website: 141 } as const;
/** Campi di testo della schermata finale. */
export const FIELDS = { name: 124, comment: 122 } as const;

export function titleStage(showCursor = true): Stage {
  return {
    frame: TITLE_FRAME, clips: {}, unnamed: { [CURSOR_CHECKBOX]: { frame: showCursor ? 2 : 3 } }, text: { version: VERSION },
  };
}

/** Lo sfondo della classifica, che l'originale teneva sul suo sito: il paesaggio senza la scritta GAME OVER. */
export function highscoreStage(): Stage {
  return { frame: SENT_FRAME, clips: {}, unnamed: {}, text: {}, hidden: [GAME_OVER_TEXT, 35] };
}

export function creditsStage(): Stage {
  return { frame: CREDITS_FRAME, clips: {}, unnamed: {}, text: {} };
}

/** `live` serve a muoversi anche fra un fotogramma del gioco e l'altro: dov'è il puntatore e quanto manca al prossimo. */
export function matchStage(match: Match, live?: { mouseX: number; progress: number }): Stage {
  if (match.tick === 0) return titleStage();
  const basketX = live?.mouseX ?? match.basketX;
  const tween = live?.progress;
  const clips: Record<string, ClipState> = {
    // Il cesto ha una parte dietro e una davanti agli oggetti.
    korb_hg: { x: basketX - 400 },
    korb_vg: { x: basketX - 66 },
  };
  if (match.secondsLeft <= LOW_TIME) clips["timecolor"] = { color: RED };
  HENS_X.forEach((_, i) => (clips[`huhn${i + 1}`] = { frame: match.hens[i]! }));
  for (const [name, clip] of Object.entries(POPUP_CLIPS)) {
    const { x, frame } = match.popups[name as PopupName];
    clips[clip] = { x, frame: Math.max(1, frame), tween: frame < POPUP_END ? tween : undefined };
  }
  for (const [name, clip] of Object.entries(STAIN_CLIPS)) clips[clip] = { x: match.stains[name as StainName] };
  for (const [kind, clip] of Object.entries(FALLING_CLIPS)) {
    const falling = match.falling?.kind === kind && match.falling.frame < LANDED ? match.falling : undefined;
    clips[clip] = falling ? { x: falling.x, frame: falling.frame, tween } : { x: OFFSTAGE };
  }
  return {
    frame: match.phase === "countdown" ? match.tick + 1 : match.phase === "playing" ? PLAY_FRAME : OVER_FRAME,
    tween: match.phase === "countdown" ? tween : undefined,
    clips,
    unnamed: {},
    text: {
      punkte: String(match.score),
      zeit: String(match.secondsLeft),
      st_normal: String(match.caught.normal),
      st_silber: String(match.caught.silver),
      st_gold: String(match.caught.gold),
      st_kacke: String(match.caught.dropping),
      st_missed: String(match.missed),
    },
  };
}
