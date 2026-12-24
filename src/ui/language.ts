import { readSetting, writeSetting } from "../settings.ts";

export type Language = "en" | "de";

/** Testi degli elementi aggiunti sopra il gioco. Il tedesco è la lingua dell'originale. */
export const TEXTS = {
  en: {
    name: "Name", comment: "Comment", send: "Continue", title: "High scores", endlessTitle: "High scores: Endless", place: "Rank", points: "Score", date: "Date",
    empty: "No entries yet.", again: "Play again", next: "Continue", paused: "Paused", resume: "Resume", restart: "Restart match", quit: "Quit to title", pause: "Pause", fullscreen: "Full screen",
    graphics: "Graphics", options: "Options", language: "Language", control: "Touch control", relative: "Relative", classic: "Classic",
    relativeHint: "Slide your finger anywhere: the basket moves along with it.", classicHint: "The basket stays right under your finger.",
    cursor: "Mouse pointer in game", done: "Done", padHint: "▲▼ letter   ▶ next   ◀ delete   A / ✕ confirm", locale: "en-GB",
    endless: "Endless", level: "Level", combo: "Combo",
    endlessRules: "Broken eggs and droppings cost a life.\nA golden egg gives one back.\nCatch 10 in a row for more points.",
  },
  de: {
    name: "Name", comment: "Kommentar", send: "Weiter", title: "Highscore", endlessTitle: "Highscore: Endlos", place: "Platz", points: "Punkte", date: "Datum",
    empty: "Noch keine Einträge.", again: "Nochmal spielen", next: "Weiter", paused: "Pause", resume: "Weiterspielen", restart: "Neu starten", quit: "Zum Startbild", pause: "Pause", fullscreen: "Vollbild",
    graphics: "Grafik", options: "Optionen", language: "Sprache", control: "Touch-Steuerung", relative: "Relativ", classic: "Klassisch",
    relativeHint: "Irgendwo wischen: Der Korb bewegt sich mit.", classicHint: "Der Korb bleibt direkt unter dem Finger.",
    cursor: "Mauszeiger im Spiel", done: "Fertig", padHint: "▲▼ Buchstabe   ▶ weiter   ◀ löschen   A / ✕ bestätigen", locale: "de-DE",
    endless: "Endlos", level: "Level", combo: "Serie",
    endlessRules: "Kaputte Eier und Kleckse kosten ein Leben.\nEin goldenes Ei gibt eins zurück.\n10 Treffer in Folge bringen mehr Punkte.",
  },
} as const;

const KEY = "language";

export function savedLanguage(storage: Storage | undefined): Language {
  return readSetting(storage, KEY) === "de" ? "de" : "en";
}

/** Traduce gli elementi della pagina che hanno `data-text` o `data-label` e ricorda la scelta. */
export function applyLanguage(language: Language, storage: Storage | undefined): void {
  const texts: Record<string, string> = TEXTS[language];
  for (const target of document.querySelectorAll<HTMLElement>("[data-text]")) target.textContent = texts[target.dataset["text"]!]!;
  for (const target of document.querySelectorAll<HTMLElement>("[data-label]")) target.ariaLabel = texts[target.dataset["label"]!]!;
  for (const id of ["overlay", "pause", "options"]) document.getElementById(id)!.lang = language;
  writeSetting(storage, KEY, language);
}
