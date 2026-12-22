export type Language = "en" | "de";

/** Testi degli elementi aggiunti sopra il gioco. Il tedesco è la lingua dell'originale. */
export const TEXTS = {
  en: {
    name: "Name", comment: "Comment", send: "Continue", title: "High scores", place: "Rank", points: "Score", date: "Date",
    empty: "No entries yet.", again: "Play again", next: "Continue", locale: "en-GB",
  },
  de: {
    name: "Name", comment: "Kommentar", send: "Weiter", title: "Highscore", place: "Platz", points: "Punkte", date: "Datum",
    empty: "Noch keine Einträge.", again: "Nochmal spielen", next: "Weiter", locale: "de-DE",
  },
} as const;

const KEY = "eggchase.language";

export function savedLanguage(storage: Storage | undefined): Language {
  try {
    return storage?.getItem(KEY) === "de" ? "de" : "en";
  } catch {
    return "en";
  }
}

/** Traduce gli elementi della pagina che hanno `data-text` o `data-label` e ricorda la scelta. */
export function applyLanguage(language: Language, storage: Storage | undefined): void {
  const texts: Record<string, string> = TEXTS[language];
  for (const target of document.querySelectorAll<HTMLElement>("[data-text]")) target.textContent = texts[target.dataset["text"]!]!;
  for (const target of document.querySelectorAll<HTMLElement>("[data-label]")) target.ariaLabel = texts[target.dataset["label"]!]!;
  document.getElementById("overlay")!.lang = language;
  try {
    storage?.setItem(KEY, language);
  } catch (error) {
    console.error("Lingua non salvata", error);
  }
}
