import { clamp } from "./draw.ts";

const HEN_FRAMES = 14;
/** Altezza a cui l'oggetto lascia la gallina. */
const FALL_FROM = 88.5;

/** Altezza dell'oggetto dopo `frames` fotogrammi di caduta: la stessa curva dell'originale, valida anche a metà fotogramma. */
export const fallHeight = (frames: number): number => FALL_FROM + 10.163 * frames + 0.5371 * frames * frames;

/** `progress` per ciò che a ogni tick avanza di `step` fotogrammi invece di uno: conta da un fotogramma prima dell'ultimo. */
export const within = (progress: number, step: number): number => 1 + (progress - 1) * step;

/** Quanto la gallina è impegnata a deporre, da 0 a 1. `frame` va da 1, ferma, a 14. */
export function layingAt(frame: number, progress: number): number {
  if (frame === 1) return 0;
  const t = clamp((frame - 2 + progress) / (HEN_FRAMES - 1));
  return Math.sin(Math.PI * t) ** 0.6;
}

/** Quanto sono chiuse le palpebre, da 0 a 1: ogni gallina le batte con un ritmo suo. */
export function blinkAt(time: number, hen: number): number {
  const period = 2900 + hen * 710;
  const t = (time + hen * 1370) % period;
  return t < 170 ? Math.sin((Math.PI * t) / 170) : 0;
}

/** Rimbalzo di ciò che appare: parte da 0, supera 1 e si assesta. */
export function popIn(t: number): number {
  const u = clamp(t);
  return 1 - Math.cos(u * Math.PI * 2.2) * (1 - u) ** 2;
}
