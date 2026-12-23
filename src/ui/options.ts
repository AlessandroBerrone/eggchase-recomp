import type { LookName } from "../render/looks.ts";
import type { Language } from "./language.ts";
import type { Control } from "./touch.ts";

export interface Options { look: LookName; language: Language; control: Control; showCursor: boolean; fullscreen: boolean }

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Il menu delle opzioni, uguale dalla schermata iniziale e dalla pausa. Ogni scelta vale subito. */
export class OptionsMenu {
  private readonly dialog = element<HTMLDialogElement>("options");
  private readonly showCursor = element<HTMLInputElement>("show-cursor");
  private readonly fullscreen = element<HTMLInputElement>("option-fullscreen");

  constructor(change: { [Name in keyof Options]: (value: Options[Name]) => void }) {
    for (const button of this.choices()) {
      const name = this.nameOf(button);
      button.addEventListener("click", () => (change[name] as (value: string) => void)(button.value));
    }
    this.showCursor.addEventListener("change", () => change.showCursor(this.showCursor.checked));
    this.fullscreen.addEventListener("change", () => change.fullscreen(this.fullscreen.checked));
    element("row-fullscreen").hidden = !document.fullscreenEnabled;
  }

  get open(): boolean {
    return this.dialog.open;
  }

  show(): void {
    this.dialog.showModal();
  }

  close(): void {
    this.dialog.close();
  }

  update(options: Options): void {
    for (const button of this.choices()) button.ariaPressed = String(button.value === options[this.nameOf(button)]);
    for (const hint of this.dialog.querySelectorAll<HTMLElement>("[data-control]")) hint.hidden = hint.dataset["control"] !== options.control;
    this.showCursor.checked = options.showCursor;
    this.fullscreen.checked = options.fullscreen;
  }

  private choices(): NodeListOf<HTMLButtonElement> {
    return this.dialog.querySelectorAll<HTMLButtonElement>(".choices button");
  }

  private nameOf(button: HTMLButtonElement): "look" | "language" | "control" {
    return button.parentElement!.dataset["option"] as "look" | "language" | "control";
  }
}
