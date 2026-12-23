/** Telefoni e tablet, dove si gioca con il dito. */
export const TOUCH = window.matchMedia("(pointer: coarse)");
/** Oltre, su uno schermo così piccolo, non si vede differenza: si pagherebbero solo più pixel a ogni fotogramma. */
const MAX_TOUCH_RATIO = 2;

/** Quanti pixel disegnare per ogni pixel della pagina. */
export const pixelRatio = (): number => (TOUCH.matches ? Math.min(window.devicePixelRatio, MAX_TOUCH_RATIO) : window.devicePixelRatio);
