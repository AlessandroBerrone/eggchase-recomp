import { COMBO_STEP, EndlessMatch, MAX_MULTIPLIER } from "../game/endless.ts";
import type { Match } from "../game/match.ts";

const element = (selector: string) => document.querySelector<HTMLElement>(selector)!;

/** Livello e combo della modalità senza fine, uguali in tutti gli stili. Punti e vite stanno nella barra disegnata. */
export class EndlessHud {
  private readonly root = element("#endless-hud");
  private readonly level = element("#hud-level b");
  private readonly combo = element("#hud-combo");
  private readonly multiplier = element("#hud-combo b");
  private readonly rules = element("#hud-rules");
  private shown = "";

  /** Va chiamata a ogni tick: tocca la pagina solo se qualcosa è cambiato. */
  update(match: Match | undefined): void {
    const endless = match instanceof EndlessMatch ? match : undefined;
    const state = endless ? [endless.level, endless.combo, endless.phase].join() : "";
    if (state === this.shown) return;
    this.shown = state;
    this.root.hidden = !endless;
    if (!endless) return;
    const { level, multiplier, combo, phase } = endless;
    this.set(this.level, String(level));
    this.set(this.multiplier, `×${multiplier}`);
    const filled = multiplier === MAX_MULTIPLIER ? 1 : (combo % COMBO_STEP) / COMBO_STEP;
    this.combo.style.setProperty("--filled", String(filled));
    this.rules.hidden = phase !== "countdown";
  }

  private set(target: HTMLElement, text: string): void {
    if (target.textContent === text) return;
    target.textContent = text;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) target.animate({ scale: [1.7, 1] }, { duration: 350, easing: "ease-out" });
  }
}
