import type { Rgba } from "../extract/reader.ts";
import { MAX_LIVES } from "../game/endless.ts";

/** Una riga di testo nelle coordinate dell'elemento che sostituisce, in twip; `y` è la linea di base. */
export interface Line {
  text: string; x: number; y: number; size: number; align: "left" | "center" | "right"; color: Rgba; bold?: boolean;
}
/** `keep`: tracciati dell'elemento originale da disegnare comunque, prima dei testi. */
export interface Translation { keep?: readonly number[]; lines: readonly Line[]; underline?: { y: number; color: Rgba } }

const WHITE: Rgba = [255, 255, 255, 255];
const ORANGE: Rgba = [255, 171, 0, 255];
const PRESSED: Rgba = [255, 102, 0, 255];

const credit = (text: string, y: number): Line => ({ text, x: 8000, y, size: 320, align: "center", color: WHITE });

/** Un collegamento dei titoli di coda: le parentesi restano bianche. */
function link(text: string, y: number, color: Rgba, underlined = false): Translation {
  return {
    lines: [
      { text: `[${text}]`, x: 0, y, size: 400, align: "center", color: WHITE, bold: true },
      { text, x: 0, y, size: 400, align: "center", color, bold: true },
    ],
    ...(underlined && { underline: { y: y + 40, color } }),
  };
}

/** "Zeit:", che senza limite di tempo diventa il numero di vite. */
const TIME_LABEL = 55;
const timeLabel = (text: string): Line => ({ text, x: 895, y: 416, size: 460, align: "right", color: WHITE });
/** Il "60" fermo del conto alla rovescia. */
const FIRST_TIME = 57;
export const livesTexts = (english: boolean): Readonly<Record<number, Translation>> => ({
  [TIME_LABEL]: { lines: [timeLabel(english ? "Lives:" : "Leben:")] },
  [FIRST_TIME]: { lines: [{ text: String(MAX_LIVES), x: 0, y: 416, size: 460, align: "left", color: WHITE }] },
});

/** Traduzioni dei testi tedeschi, indicate dal numero dell'elemento. Il resto del gioco è già in inglese. */
export const ENGLISH: Readonly<Record<number, Translation>> = {
  // Mauszeiger im Spiel anzeigen?
  26: { lines: [{ text: "Show mouse pointer in game?", x: 3881, y: 253, size: 280, align: "right", color: WHITE }] },
  // Punkte: e Zeit:
  53: { lines: [{ text: "Score:", x: 1561, y: 416, size: 460, align: "right", color: WHITE }] },
  [TIME_LABEL]: { lines: [timeLabel("Time:")] },
  // Kommentar:
  123: { lines: [{ text: "Comment:", x: 2355, y: 362, size: 400, align: "right", color: WHITE, bold: true }] },
  // Titoli di coda. Il pulsante "Mail" è un elemento a parte e resta al suo posto, fra "us a" e il punto esclamativo.
  126: {
    keep: [0, 1, 3, 4, 5],
    lines: [
      { ...credit("© 2001 by Frank Lamozik/LDSign", 4402), bold: true },
      credit("Eierjagd may be freely copied and passed on for private use.", 5103),
      credit("Linking to it or offering it for download on other sites only by arrangement with LDSign.", 5503),
      credit("Commercial use only with express permission.", 5903),
      credit("Do you have suggestions for improvement or ideas, or would you like", 6604),
      { ...credit("a game for your homepage? Then just send us a", 7002), x: 10850, align: "right" },
      { ...credit("!", 7002), x: 11490, align: "left" },
    ],
  },
  132: {
    lines: [
      { ...credit("Please restart the game to play again.", 290), x: 4617 },
      { ...credit("You can find the high scores on our homepage.", 688), x: 4617 },
    ],
  },
  // Fenster schliessen: normale, sotto il puntatore, premuto.
  133: link("Close window", 103, ORANGE),
  134: link("Close window", 103, ORANGE, true),
  135: link("Close window", 103, PRESSED),
  // LDSign im Internet
  137: link("LDSign on the web", 139, ORANGE),
  138: link("LDSign on the web", 139, ORANGE, true),
  139: link("LDSign on the web", 139, PRESSED),
};
