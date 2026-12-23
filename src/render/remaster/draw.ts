export type Context = CanvasRenderingContext2D;
export type Rgb = readonly [number, number, number];
export interface Rect { x: number; y: number; width: number; height: number }

export const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const rgb = ([r, g, b]: Rgb, alpha = 1): string => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alpha})`;

/** Numeri casuali ripetibili: lo stesso seme dà sempre lo stesso disegno. */
export function seeded(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sfumatura con colori a distanze date, da 0 a 1. */
export function shade(gradient: CanvasGradient, ...stops: readonly (readonly [number, string])[]): CanvasGradient {
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

export function ellipse(g: Context, x: number, y: number, rx: number, ry: number, rotation = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
}

/** Uovo centrato in un punto, alto due volte `size`. */
export function eggPath(g: Context, x: number, y: number, size: number): void {
  const s = size;
  g.beginPath();
  g.moveTo(x, y - s);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s * 0.8, y - s * 0.15, x + s * 0.78, y + s * 0.28);
  g.bezierCurveTo(x + s * 0.75, y + s * 0.75, x + s * 0.4, y + s, x, y + s);
  g.bezierCurveTo(x - s * 0.4, y + s, x - s * 0.75, y + s * 0.75, x - s * 0.78, y + s * 0.28);
  g.bezierCurveTo(x - s * 0.8, y - s * 0.15, x - s * 0.5, y - s, x, y - s);
  g.closePath();
}

/** Disegna da fermo una volta sola e poi copia; si azzera quando cambia lo schermo. */
export class SpriteCache {
  private readonly sprites = new Map<string, HTMLCanvasElement>();
  private scale = 0;
  private area = "";

  /** Da chiamare a ogni disegno, con la scala da pixel dell'originale a pixel del canvas e la parte visibile. */
  use(scale: number, area: Rect): void {
    const key = Object.values(area).join();
    if (scale !== this.scale || key !== this.area) this.sprites.clear();
    this.scale = scale;
    this.area = key;
  }

  draw(g: Context, key: string, { x, y, width, height }: Rect, paint: (g: Context) => void): void {
    let sprite = this.sprites.get(key);
    if (!sprite) {
      sprite = document.createElement("canvas");
      sprite.width = Math.max(1, Math.round(width * this.scale));
      sprite.height = Math.max(1, Math.round(height * this.scale));
      const context = sprite.getContext("2d")!;
      context.imageSmoothingQuality = "high";
      context.scale(sprite.width / width, sprite.height / height);
      context.translate(-x, -y);
      paint(context);
      this.sprites.set(key, sprite);
    }
    g.drawImage(sprite, x, y, width, height);
  }
}
