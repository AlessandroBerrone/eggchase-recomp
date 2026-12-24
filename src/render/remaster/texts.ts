import type { Language } from "../../ui/language.ts";

/** Testi delle schermate ridisegnate; `titleY` lascia spazio alle lettere che scendono. I titoli di coda riprendono quelli dell'originale. */
export const SCENE_TEXTS: Readonly<Record<Language, {
  title: string; titleY: number; start: string; score: string; time: string; lives: string; over: string; name: string; comment: string;
  footer: string; credits: readonly string[]; mail: string; website: string; close: string;
}>> = {
  en: {
    title: "EGGchase", titleY: 226, start: "START", score: "Score", time: "Time", lives: "Lives",
    over: "GAME OVER", name: "Name", comment: "Comment",
    footer: "Original game © 2001 Frank Lamozik/LDSign · v1.3b",
    credits: [
      "Eierjagd may be freely copied and passed on for private use.",
      "Linking to it or offering it for download on other sites",
      "only by arrangement with LDSign.",
      "Commercial use only with express permission.",
      "",
      "Do you have suggestions for improvement or ideas,",
      "or would you like a game for your homepage?",
      "Then just send LDSign a mail!",
    ],
    mail: "Mail", website: "LDSign on the web", close: "Close window",
  },
  de: {
    title: "eierjagd", titleY: 208, start: "START", score: "Punkte", time: "Zeit", lives: "Leben",
    over: "GAME OVER", name: "Name", comment: "Kommentar",
    footer: "Originalspiel © 2001 Frank Lamozik/LDSign · v1.3b",
    credits: [
      "Eierjagd darf zur privaten Verwendung frei kopiert und weitergegeben werden.",
      "Verlinkung von bzw. Download aus anderen Seiten,",
      "bitte nur nach Absprache mit LDSign.",
      "Kommerzielle Nutzung nur nach ausdrücklicher Genehmigung.",
      "",
      "Haben Sie Verbesserungsvorschläge, Anregungen",
      "oder wünschen Sie sich ein Spiel für Ihre Homepage?",
      "Dann schicken Sie LDSign eine Mail!",
    ],
    mail: "Mail", website: "LDSign im Internet", close: "Fenster schließen",
  },
};
export const CREDITS_TITLE = "© 2001 by Frank Lamozik/LDSign";
