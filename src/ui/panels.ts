import type { Score } from "../game/highscores.ts";
import type { Box } from "../render/renderer.ts";

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const formatDate = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

function place(target: HTMLElement, { x, y, width, height }: Box): void {
  Object.assign(target.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
}

/** I campi di fine partita: elementi veri della pagina, sopra i riquadri disegnati dall'originale. */
export class ResultForm {
  private readonly form = element<HTMLFormElement>("result");
  private readonly name = element<HTMLInputElement>("name");
  private readonly comment = element<HTMLTextAreaElement>("comment");

  constructor(boxes: { name: Box; comment: Box; send: Box }, submit: (name: string, comment: string) => void) {
    place(this.name, boxes.name);
    place(this.comment, boxes.comment);
    place(element("send"), boxes.send);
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
}

export class ScoreTable {
  private readonly panel = element("highscores");
  private readonly rows = element("scores");
  private readonly next = element<HTMLButtonElement>("next");

  constructor(close: () => void) {
    this.next.addEventListener("click", () => {
      this.panel.hidden = true;
      close();
    });
  }

  /** `latest` è la posizione del punteggio appena ottenuto. */
  show(scores: readonly Score[], latest: number | undefined): void {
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
    this.next.focus();
  }
}
