import type { Score } from "../game/highscores.ts";
import type { Mode } from "../game/match.ts";
import type { Best, GoalId, Outcome, Progress, Result } from "../game/progress.ts";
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

/** Una riga del riepilogo: `best` è il primato corrispondente, se c'è. */
interface Tally { label: "normal" | "silver" | "gold" | "eggs" | "missed" | "dropping"; best?: keyof Best; count(result: Result): number }
const TALLIES: readonly Tally[] = [
  { label: "normal", best: "normal", count: ({ caught }) => caught.normal },
  { label: "silver", best: "silver", count: ({ caught }) => caught.silver },
  { label: "gold", best: "gold", count: ({ caught }) => caught.gold },
  { label: "eggs", best: "eggs", count: ({ caught }) => caught.normal + caught.silver + caught.gold },
  { label: "missed", best: "missed", count: ({ missed }) => missed },
  { label: "dropping", count: ({ caught }) => caught.dropping },
];

export interface FinishedMatch { result: Result; outcome: Outcome; /** Posizione in classifica, da 0. */ rank: number | undefined }

type Tab = "match" | "scores" | "goals";
const TABS: readonly Tab[] = ["match", "scores", "goals"];

function create<Name extends keyof HTMLElementTagNameMap>(name: Name, text = "", className = ""): HTMLElementTagNameMap[Name] {
  return Object.assign(document.createElement(name), { textContent: text, className });
}

/** Riepilogo, classifica e obiettivi, in tre schede. Si apre a fine partita e dalla schermata iniziale. */
export class ResultsPanel {
  private readonly panel = element("highscores");
  private readonly again = element<HTMLButtonElement>("again");
  private readonly next = element<HTMLButtonElement>("next");
  private readonly other = element<HTMLButtonElement>("other-mode");
  /** Aperto dalla schermata iniziale, senza una partita appena finita. */
  private browsing = false;

  constructor(actions: { again(): void; next(): void; back(): void; otherMode(): void }) {
    // Tenere premuto Invio alla conferma del nome non deve far partire subito una nuova partita.
    this.panel.addEventListener("keydown", (event) => {
      if (event.repeat && event.key === "Enter") event.preventDefault();
    });
    this.again.addEventListener("click", () => this.leave(actions.again));
    this.next.addEventListener("click", () => this.leave(this.browsing ? actions.back : actions.next));
    this.other.addEventListener("click", () => {
      actions.otherMode();
      this.other.focus();
    });
    for (const tab of TABS) this.tab(tab).addEventListener("click", () => this.open(tab));
    element("tabs").addEventListener("keydown", (event) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      const current = TABS.findIndex((tab) => this.tab(tab) === event.target);
      if (step === undefined || current < 0) return;
      const tab = TABS[(current + step + TABS.length) % TABS.length]!;
      this.open(tab);
      this.tab(tab).focus();
    });
  }

  /** `finished` manca se si guardano solo i record. */
  show(mode: Mode, scores: readonly Score[], progress: Progress, language: Language, finished?: FinishedMatch): void {
    // Cambiando modalità si resta sulla scheda che si stava guardando.
    const tab = this.panel.hidden ? "match" : TABS.find((name) => !element(`${name}-panel`).hidden)!;
    this.browsing = finished === undefined;
    this.fillMatch(mode, progress, language, finished);
    this.fillScores(scores, finished?.rank, language);
    this.fillGoals(progress, language, finished?.outcome.reached ?? []);
    this.again.hidden = this.browsing;
    this.other.hidden = !this.browsing;
    this.other.querySelector("span")!.textContent = TEXTS[language][mode === "endless" ? "classicRecords" : "endlessRecords"];
    this.next.querySelector("span")!.textContent = TEXTS[language][this.browsing ? "back" : "next"];
    this.panel.hidden = false;
    this.open(tab);
    (this.browsing ? this.next : this.again).focus();
  }

  /** Torna alla schermata iniziale, se da lì si era arrivati. */
  goBack(): void {
    if (this.browsing && !this.panel.hidden) this.next.click();
  }

  private leave(action: () => void): void {
    this.panel.hidden = true;
    action();
  }

  private tab(name: Tab): HTMLElement {
    return element(`tab-${name}`);
  }

  private open(selected: Tab): void {
    for (const tab of TABS) {
      this.tab(tab).ariaSelected = String(tab === selected);
      // Con Tab si passa dalle schede ai pulsanti; fra una scheda e l'altra si usano le frecce.
      this.tab(tab).tabIndex = tab === selected ? 0 : -1;
      element(`${tab}-panel`).hidden = tab !== selected;
    }
  }

  private fillMatch(mode: Mode, { records: { best, totals } }: Progress, language: Language, finished: FinishedMatch | undefined): void {
    const texts = TEXTS[language];
    const number = new Intl.NumberFormat(texts.locale);
    this.tab("match").textContent = finished ? texts.summary : texts.records;
    const headline = element("headline");
    const score = finished ? finished.result.score : best.score;
    const prefix = mode === "endless" ? `${texts.endless} · ` : "";
    headline.replaceChildren(create("span", `${prefix}${finished ? texts.points : texts.bestScore}: `), create("strong", score === undefined ? "–" : number.format(score)));
    if (finished) {
      const isRecord = finished.outcome.improved.has("score");
      headline.append(create("span", isRecord ? texts.newRecord : `${texts.record}: ${number.format(best.score!)}`, isRecord ? "badge" : "aside"));
    }
    element("match-panel").toggleAttribute("data-browsing", !finished);
    // Senza fine si gioca finché si sbaglia: poche uova mancate non sono un primato.
    const tallies = TALLIES.map((tally) => (mode === "endless" && tally.label === "missed" ? { ...tally, best: undefined } : tally));
    element("tallies").replaceChildren(...tallies.filter(({ best: key }) => finished || key).map(({ label, best: key, count }) => {
      const row = create("tr");
      const title = create("th", texts.tallies[label]);
      title.scope = "row";
      title.dataset["item"] = label;
      const record = key && best[key];
      const cell = create("td", record === undefined ? "–" : number.format(record));
      if (key && finished?.outcome.improved.has(key)) cell.prepend(create("span", texts.new, "badge"));
      row.append(title, ...(finished ? [create("td", number.format(count(finished.result)))] : []), cell);
      return row;
    }));
    const notes: string[] = [];
    if (finished) {
      if (finished.rank !== undefined) notes.push(`${texts.title}: ${texts.place} ${finished.rank + 1}`);
      const { reached } = finished.outcome;
      if (reached.length > 0) notes.push(`${texts.goalsReached}: ${reached.map((id) => texts.goalNames[id]).join(", ")}`);
    } else notes.push(`${texts.matches}: ${number.format(totals.matches)}`, `${texts.totalEggs}: ${number.format(totals.eggs)}`);
    element("summary-note").textContent = notes.join("  ·  ");
  }

  /** `latest` è la posizione del punteggio appena ottenuto. */
  private fillScores(scores: readonly Score[], latest: number | undefined, language: Language): void {
    const formatDate = new Intl.DateTimeFormat(TEXTS[language].locale, { day: "2-digit", month: "2-digit", year: "numeric" });
    element("scores").replaceChildren(...scores.map((score, i) => {
      const row = create("tr");
      const date = new Date(score.date);
      const cells = [`${i + 1}.`, score.name, score.comment, String(score.points), Number.isNaN(date.getTime()) ? "" : formatDate.format(date)];
      row.append(...cells.map((text) => Object.assign(create("td", text), { title: text })));
      if (i === latest) row.setAttribute("aria-current", "true");
      return row;
    }));
    element("no-scores").hidden = scores.length > 0;
  }

  private fillGoals(progress: Progress, language: Language, reached: readonly GoalId[]): void {
    const texts = TEXTS[language];
    const number = new Intl.NumberFormat(texts.locale);
    const { goals, records } = progress;
    this.tab("goals").textContent = `${texts.goals} ${goals.filter((goal) => progress.done(goal)).length}/${goals.length}`;
    element("goals").replaceChildren(...goals.map((goal) => {
      const item = create("li");
      const done = progress.done(goal);
      item.toggleAttribute("data-done", done);
      item.append(create("strong", texts.goalNames[goal.id]), create("span", texts.goalHints[goal.id]));
      if (reached.includes(goal.id)) item.append(create("em", texts.new, "badge"));
      else if (done) item.append(Object.assign(create("em", "✓"), { ariaLabel: texts.reached, role: "img" }));
      else if (goal.target > 1) {
        const value = Math.max(0, goal.value(records));
        item.append(create("em", `${number.format(value)} / ${number.format(goal.target)}`));
        item.style.setProperty("--done", String(value / goal.target));
      }
      return item;
    }));
  }
}
