import type { Levels } from "../audio/sounds.ts";
import type { LookName } from "../render/looks.ts";
import type { Language } from "./language.ts";
import { toView, viewSize } from "./landscape.ts";
import type { Control } from "./touch.ts";

export interface Options extends Levels { look: LookName; language: Language; control: Control; showCursor: boolean; fullscreen: boolean }

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Il menu delle opzioni, uguale dalla schermata iniziale e dalla pausa. Ogni scelta vale subito. */
export class OptionsMenu {
  private readonly dialog = element<HTMLDialogElement>("options");
  private readonly sound = element<HTMLInputElement>("option-sound");
  private readonly volumes = { music: element<HTMLInputElement>("volume-music"), effects: element<HTMLInputElement>("volume-effects") };
  private readonly showCursor = element<HTMLInputElement>("show-cursor");
  private readonly fullscreen = element<HTMLInputElement>("option-fullscreen");

  constructor(
    change: { [Name in keyof Options]: (value: Options[Name]) => void },
    { closed, tryEffects }: { closed: () => void; tryEffects: () => void },
  ) {
    for (const button of this.choices()) {
      const name = this.nameOf(button);
      button.addEventListener("click", () => (change[name] as (value: string) => void)(button.value));
    }
    this.sound.addEventListener("change", () => change.sound(this.sound.checked));
    for (const name of ["music", "effects"] as const) {
      this.volumes[name].addEventListener("input", () => change[name](this.volumes[name].valueAsNumber));
      slideWhenTurned(this.volumes[name]);
    }
    // La musica si sente già da sola, gli effetti no: al rilascio del cursore se ne prova uno.
    this.volumes.effects.addEventListener("change", tryEffects);
    this.dialog.addEventListener("close", closed);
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
    this.sound.checked = options.sound;
    this.volumes.music.valueAsNumber = options.music;
    this.volumes.effects.valueAsNumber = options.effects;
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

/** Con la pagina girata il dito corre in verticale, e i cursori del browser seguono solo gli spostamenti orizzontali. */
function slideWhenTurned(slider: HTMLInputElement): void {
  const slide = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || !("turned" in document.documentElement.dataset)) return;
    const page = viewSize();
    const { left, right, top, bottom } = slider.getBoundingClientRect();
    const [a, b] = [toView({ clientX: left, clientY: top }, page).x, toView({ clientX: right, clientY: bottom }, page).x];
    const part = (toView(event, page).x - Math.min(a, b)) / Math.abs(b - a);
    slider.valueAsNumber = Number(slider.max) * Math.max(0, Math.min(1, part));
    slider.dispatchEvent(new Event("input"));
  };
  slider.addEventListener("pointerdown", slide);
  slider.addEventListener("pointermove", slide);
}
