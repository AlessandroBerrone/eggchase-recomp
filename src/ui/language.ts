import { readSetting, writeSetting } from "../settings.ts";

export type Language = "en" | "de";

/** Testi degli elementi aggiunti sopra il gioco. Il tedesco è la lingua dell'originale. */
export const TEXTS = {
  en: {
    name: "Name", comment: "Comment", send: "Continue", title: "High scores", place: "Rank", points: "Score", date: "Date",
    empty: "No entries yet.", again: "Play again", next: "Continue", paused: "Paused", resume: "Resume", restart: "Restart match", quit: "Quit to title", pause: "Pause", fullscreen: "Full screen",
    graphics: "Graphics", options: "Options", language: "Language", control: "Touch control", relative: "Relative", classic: "Classic",
    relativeHint: "Slide your finger anywhere: the basket moves along with it.", classicHint: "The basket stays right under your finger.",
    sound: "Sound", music: "Music", effects: "Sound effects",
    cursor: "Mouse pointer in game", results: "Results", summary: "This match", records: "Records", goals: "Goals", back: "Back",
    thisMatch: "This match", record: "Record", newRecord: "New record!", new: "New!", reached: "Reached", bestScore: "Best score",
    matches: "Matches played", totalEggs: "Eggs caught in all", goalsReached: "Goals reached",
    tallies: { normal: "Normal eggs", silver: "Silver eggs", gold: "Golden eggs", eggs: "All eggs caught", missed: "Eggs missed", dropping: "Droppings caught" },
    goalNames: {
      first: "First basket", matches10: "Regular", score50: "Good hands", eggs1000: "Egg farmer", score100: "Sharp eye",
      gold50: "Gold digger", score150: "Egg master", gold5: "Gold rush", clean: "Clean basket", perfect: "Not one broken",
      level5: "Warmed up", level10: "Lightning basket", score250: "On a roll", score750: "Endless legend", combo40: "Full multiplier", clean60: "Spotless",
    },
    goalHints: {
      first: "Finish a match", matches10: "Finish 10 matches", score50: "Score 50 in a match", eggs1000: "Catch 1,000 eggs in all", score100: "Score 100 in a match",
      gold50: "Catch 50 golden eggs in all", score150: "Score 150 in a match", gold5: "Catch 5 golden eggs in a match",
      clean: "Catch 40 eggs and no droppings", perfect: "Finish without missing an egg",
      level5: "Reach level 5", level10: "Reach level 10", score250: "Score 250 in a match", score750: "Score 750 in a match",
      combo40: "Catch 40 eggs in a row, for ×5", clean60: "Catch 60 eggs and no droppings",
    },
    done: "Done", padHint: "▲▼ letter   ▶ next   ◀ delete   A / ✕ confirm", locale: "en-GB",
    endless: "Endless", endlessRecords: "Records: Endless", classicRecords: "Records: 60 seconds", level: "Level", combo: "Combo",
    endlessRules: "Broken eggs and droppings cost a life.\nA golden egg gives one back.\nCatch 10 in a row for more points.",
  },
  de: {
    name: "Name", comment: "Kommentar", send: "Weiter", title: "Highscore", place: "Platz", points: "Punkte", date: "Datum",
    empty: "Noch keine Einträge.", again: "Nochmal spielen", next: "Weiter", paused: "Pause", resume: "Weiterspielen", restart: "Neu starten", quit: "Zum Startbild", pause: "Pause", fullscreen: "Vollbild",
    graphics: "Grafik", options: "Optionen", language: "Sprache", control: "Touch-Steuerung", relative: "Relativ", classic: "Klassisch",
    relativeHint: "Irgendwo wischen: Der Korb bewegt sich mit.", classicHint: "Der Korb bleibt direkt unter dem Finger.",
    sound: "Ton", music: "Musik", effects: "Effekte",
    cursor: "Mauszeiger im Spiel", results: "Ergebnisse", summary: "Dieses Spiel", records: "Rekorde", goals: "Ziele", back: "Zurück",
    thisMatch: "Dieses Spiel", record: "Rekord", newRecord: "Neuer Rekord!", new: "Neu!", reached: "Erreicht", bestScore: "Beste Punktzahl",
    matches: "Gespielte Partien", totalEggs: "Gefangene Eier insgesamt", goalsReached: "Ziele erreicht",
    tallies: { normal: "Normale Eier", silver: "Silberne Eier", gold: "Goldene Eier", eggs: "Alle gefangenen Eier", missed: "Verpasste Eier", dropping: "Gefangener Mist" },
    goalNames: {
      first: "Erster Korb", matches10: "Stammgast", score50: "Gute Hände", eggs1000: "Eierbauer", score100: "Scharfes Auge",
      gold50: "Goldgräber", score150: "Eiermeister", gold5: "Goldrausch", clean: "Sauberer Korb", perfect: "Keins zerbrochen",
      level5: "Warmgelaufen", level10: "Blitzkorb", score250: "Guter Lauf", score750: "Endlos-Legende", combo40: "Volle Serie", clean60: "Blitzsauber",
    },
    goalHints: {
      first: "Ein Spiel beenden", matches10: "10 Spiele beenden", score50: "50 Punkte in einem Spiel", eggs1000: "Insgesamt 1.000 Eier fangen", score100: "100 Punkte in einem Spiel",
      gold50: "Insgesamt 50 goldene Eier fangen", score150: "150 Punkte in einem Spiel", gold5: "5 goldene Eier in einem Spiel",
      clean: "40 Eier fangen, aber keinen Mist", perfect: "Kein Ei verpassen",
      level5: "Level 5 erreichen", level10: "Level 10 erreichen", score250: "250 Punkte in einem Spiel", score750: "750 Punkte in einem Spiel",
      combo40: "40 Eier in Folge fangen, für ×5", clean60: "60 Eier fangen, aber keinen Mist",
    },
    done: "Fertig", padHint: "▲▼ Buchstabe   ▶ weiter   ◀ löschen   A / ✕ bestätigen", locale: "de-DE",
    endless: "Endlos", endlessRecords: "Rekorde: Endlos", classicRecords: "Rekorde: 60 Sekunden", level: "Level", combo: "Serie",
    endlessRules: "Kaputte Eier und Kleckse kosten ein Leben.\nEin goldenes Ei gibt eins zurück.\n10 Treffer in Folge bringen mehr Punkte.",
  },
} as const;

const KEY = "language";

export function savedLanguage(storage: Storage | undefined): Language {
  return readSetting(storage, KEY) === "de" ? "de" : "en";
}

/** Traduce gli elementi della pagina che hanno `data-text` o `data-label` e ricorda la scelta. */
export function applyLanguage(language: Language, storage: Storage | undefined): void {
  const texts = TEXTS[language] as unknown as Record<string, string>;
  for (const target of document.querySelectorAll<HTMLElement>("[data-text]")) target.textContent = texts[target.dataset["text"]!]!;
  for (const target of document.querySelectorAll<HTMLElement>("[data-label]")) target.ariaLabel = texts[target.dataset["label"]!]!;
  for (const id of ["overlay", "pause", "options"]) document.getElementById(id)!.lang = language;
  writeSetting(storage, KEY, language);
}
