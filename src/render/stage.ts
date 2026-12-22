import type { Rgba } from "../extract/reader.ts";
import { HENS_X, OFFSTAGE, type Kind, type Match, type PopupName, type StainName } from "../game/match.ts";

/** Ciò che gli script dell'originale cambiano in una clip: posizione (in pixel), fotogramma, colore. */
export interface ClipState { x?: number; frame?: number; color?: Rgba }

/** Tutto ciò che serve a disegnare un istante: il fotogramma principale e lo stato di clip e testi. */
export interface Stage {
  frame: number;
  clips: Record<string, ClipState>;
  /** Clip senza nome, indicate dal numero dell'elemento. */
  unnamed: Record<number, ClipState>;
  text: Record<string, string>;
}

const TITLE_FRAME = 1;
const PLAY_FRAME = 102;
const OVER_FRAME = 105;
/** Casella "mostra il puntatore" della schermata iniziale: fotogramma 2 = spuntata. */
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

export function titleStage(): Stage {
  return { frame: TITLE_FRAME, clips: {}, unnamed: { [CURSOR_CHECKBOX]: { frame: 2 } }, text: { version: VERSION } };
}

export function matchStage(match: Match): Stage {
  if (match.tick === 0) return titleStage();
  const clips: Record<string, ClipState> = {
    // Il cesto ha una parte dietro e una davanti agli oggetti.
    korb_hg: { x: match.basketX - 400 },
    korb_vg: { x: match.basketX - 66 },
  };
  if (match.secondsLeft <= LOW_TIME) clips["timecolor"] = { color: RED };
  HENS_X.forEach((_, i) => (clips[`huhn${i + 1}`] = { frame: match.hens[i]! }));
  for (const [name, clip] of Object.entries(POPUP_CLIPS)) {
    const { x, frame } = match.popups[name as PopupName];
    clips[clip] = { x, frame: Math.max(1, frame) };
  }
  for (const [name, clip] of Object.entries(STAIN_CLIPS)) clips[clip] = { x: match.stains[name as StainName] };
  for (const [kind, clip] of Object.entries(FALLING_CLIPS)) {
    const falling = match.falling?.kind === kind && match.falling.frame < LANDED ? match.falling : undefined;
    clips[clip] = falling ? { x: falling.x, frame: falling.frame } : { x: OFFSTAGE };
  }
  return {
    frame: match.phase === "countdown" ? match.tick + 1 : match.phase === "playing" ? PLAY_FRAME : OVER_FRAME,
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
