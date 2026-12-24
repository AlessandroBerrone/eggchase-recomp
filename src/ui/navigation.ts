import type { Direction } from "./gamepad.ts";
import { toView, type ViewSize } from "./landscape.ts";

interface Edges { left: number; right: number; top: number; bottom: number }

/** Elementi della stessa riga, anche se non perfettamente allineati. */
const SAME_ROW = 12;

/** Sposta il fuoco sul controllo più vicino in una direzione, fra quelli visibili in `root`. Destra e sinistra su un cursore ne cambiano il valore. */
export function moveFocus(root: HTMLElement, direction: Direction, page: ViewSize): void {
  const controls = [...root.querySelectorAll<HTMLElement>("button, input")].filter((control) => control.checkVisibility({ visibilityProperty: true }));
  const current = controls.find((control) => control === document.activeElement);
  if (!current) {
    controls[0]?.focus();
    return;
  }
  if (current instanceof HTMLInputElement && current.type === "range" && (direction === "left" || direction === "right")) {
    if (direction === "left") current.stepDown();
    else current.stepUp();
    for (const type of ["input", "change"]) current.dispatchEvent(new Event(type));
    return;
  }
  const from = edges(current, page);
  const options = controls.filter((control) => control !== current).map((control) => ({ control, ...distance(from, edges(control, page), direction) }))
    .filter(({ gap, overlaps }) => gap >= -1 && (overlaps || direction === "up" || direction === "down"));
  // Prima la riga più vicina, poi il controllo meno spostato di lato.
  const nearest = Math.min(...options.map(({ gap }) => gap));
  const [best] = options.filter(({ gap }) => gap <= nearest + SAME_ROW).sort((a, b) => a.offset - b.offset);
  best?.control.focus();
}

function distance(from: Edges, to: Edges, direction: Direction): { gap: number; offset: number; overlaps: boolean } {
  const gap = { up: from.top - to.bottom, down: to.top - from.bottom, left: from.left - to.right, right: to.left - from.right }[direction];
  const vertical = direction === "up" || direction === "down";
  const [a, b, c, d] = vertical ? [from.left, from.right, to.left, to.right] : [from.top, from.bottom, to.top, to.bottom];
  return { gap, offset: Math.abs(a + b - c - d) / 2, overlaps: a < d && c < b };
}

/** Come si vede il controllo da chi gioca: la pagina può essere ruotata. */
function edges(control: HTMLElement, page: ViewSize): Edges {
  const { left, right, top, bottom } = control.getBoundingClientRect();
  const a = toView({ clientX: left, clientY: top }, page);
  const b = toView({ clientX: right, clientY: bottom }, page);
  return { left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) };
}
