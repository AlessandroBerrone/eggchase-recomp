import type { Score } from "../game/highscores.ts";
import type { Mode } from "../game/match.ts";
import type { Box } from "../render/renderer.ts";
import type { Direction, PadButton } from "./gamepad.ts";
import { TEXTS, type Language } from "./language.ts";

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** I caratteri che si scelgono con il gamepad. */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ";

/** Scrive un nome come nei vecchi giochi da bar: su e giù cambiano l'ultima lettera, destra ne aggiunge una, sinistra la toglie. */
export function spell(name: string, direction: Direction): string {
  if (direction === "left") return name.slice(0, -1);
  if (direction === "right" || name === "") return name + LETTERS[0];
  const letter = LETTERS.indexOf(name.at(-1)!.toUpperCase());
  const next = letter < 0 ? 0 : (letter + (direction === "up" ? 1 : -1) + LETTERS.length) % LETTERS.length;
  return name.slice(0, -1) + LETTERS[next];
}

function place(target: HTMLElement, { x, y, width, height }: Box): void {
  Object.assign(target.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
}

/** I campi di fine partita: elementi veri della pagina, sopra i riquadri disegnati dall'originale. */
export class ResultForm {
  private readonly form = element<HTMLFormElement>("result");
  private readonly name = element<HTMLInputElement>("name");
  private readonly comment = element<HTMLTextAreaElement>("comment");
  private readonly send = element<HTMLButtonElement>("send");

  constructor(boxes: { name: Box; comment: Box; send: Box }, submit: (name: string, comment: string) => void) {
    place(this.name, boxes.name);
    place(this.comment, boxes.comment);
    place(this.send, boxes.send);
    // Come nell'originale, Invio conferma anche dal commento, ma non mentre si compone un carattere.
    this.comment.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.shiftKey) return;
      event.preventDefault();
      if (!event.isComposing && event.keyCode !== 229) this.form.requestSubmit();
    });
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.form.hidden = true;
      submit(this.name.value.trim(), this.comment.value.trim());
    });
  }

  show(): void {
    this.form.reset();
    this.form.hidden = false;
    this.name.focus();
  }

  /** Chi ha in mano un gamepad non vuole la tastiera del telefono sopra al gioco. */
  usePad(active: boolean): void {
    this.name.inputMode = active ? "none" : "";
  }

  step(direction: Direction): void {
    if (document.activeElement !== this.name) {
      this.name.focus();
      return;
    }
    const next = spell(this.name.value, direction);
    if (next.length <= this.name.maxLength) this.name.value = next;
    this.name.setSelectionRange(this.name.value.length, this.name.value.length);
  }

  press(button: PadButton): void {
    if (button === "back") this.name.focus();
    else if (document.activeElement === this.send) this.form.requestSubmit();
    else this.send.focus();
  }
}

export class ScoreTable {
  private readonly panel = element("highscores");
  private readonly title = element("highscores-title");
  private readonly rows = element("scores");
  private readonly again = element<HTMLButtonElement>("again");

  constructor(playAgain: () => void, close: () => void) {
    // Tenere premuto Invio alla conferma del nome non deve far partire subito una nuova partita.
    this.panel.addEventListener("keydown", (event) => {
      if (event.repeat && event.key === "Enter") event.preventDefault();
    });
    for (const [button, action] of [[this.again, playAgain], [element("next"), close]] as const) {
      button.addEventListener("click", () => {
        this.panel.hidden = true;
        action();
      });
    }
  }

  /** `latest` è la posizione del punteggio appena ottenuto. */
  show(scores: readonly Score[], latest: number | undefined, language: Language, mode: Mode): void {
    const title = mode === "endless" ? "endlessTitle" : "title";
    this.title.dataset["text"] = title;
    this.title.textContent = TEXTS[language][title];
    const formatDate = new Intl.DateTimeFormat(TEXTS[language].locale, { day: "2-digit", month: "2-digit", year: "numeric" });
    this.rows.replaceChildren(...scores.map((score, i) => {
      const row = document.createElement("tr");
      const date = new Date(score.date);
      const cells = [`${i + 1}.`, score.name, score.comment, String(score.points), Number.isNaN(date.getTime()) ? "" : formatDate.format(date)];
      row.append(...cells.map((text) => Object.assign(document.createElement("td"), { textContent: text, title: text })));
      if (i === latest) row.setAttribute("aria-current", "true");
      return row;
    }));
    element("no-scores").hidden = scores.length > 0;
    this.panel.hidden = false;
    this.again.focus();
  }
}
