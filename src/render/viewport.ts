import type { Box } from "./renderer.ts";

export const WIDTH = 800;
export const HEIGHT = 600;
/** I paesaggi sono disegnati fin qui: abbastanza per due schermi 16:9 affiancati. Oltre restano bande ai lati. */
export const MAX_RATIO = 11 / 3;
/** Negli schermi più alti che larghi, quanto cielo si aggiunge prima di allungare anche la parte bassa. */
const EXTRA_SKY = 200;

/** Fin dove arriva il cesto senza uscire dal quadro: basta per prendere ciò che depongono le galline ai lati. */
export const BASKET_REACH = [36, 745] as const;

/** Dove sta il quadro di 800 × 600 dell'originale dentro lo schermo, in pixel dello schermo. */
export interface Fit { scale: number; left: number; top: number }

/** Il quadro dell'originale si vede sempre intero; lo spazio che avanza lo riempie il paesaggio. */
export function fitStage(width: number, height: number): Fit {
  const scale = Math.min(width / WIDTH, height / HEIGHT);
  const spare = height / scale - HEIGHT;
  const above = Math.min(spare, EXTRA_SKY) + Math.max(0, spare - EXTRA_SKY) / 2;
  // Pixel interi: a grandezza naturale la grafica del 2001 deve restare nitida.
  return { scale, left: Math.round((width - WIDTH * scale) / 2), top: Math.round(above * scale) };
}

/** Tutto ciò che si vede, in pixel dell'originale: contiene sempre il quadro da (0, 0) a (800, 600). */
export function visibleArea(width: number, height: number, { scale, left, top }: Fit): Box {
  return { x: -left / scale, y: -top / scale, width: width / scale, height: height / scale };
}
