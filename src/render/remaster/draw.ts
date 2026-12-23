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

/** Arrotonda un valore da 0 a 1 a pochi passi: così i disegni da conservare sono pochi. */
export const stepped = (value: number, steps = 12): number => Math.round(value * steps) / steps;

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
  private readonly latest = new Map<string, { key: string; sprite: HTMLCanvasElement }>();
  private scale = 0;
  private area: Rect = { x: 0, y: 0, width: 0, height: 0 };

  /** Da chiamare a ogni disegno, con la scala da pixel dell'originale a pixel del canvas e la parte visibile. */
  use(scale: number, area: Rect): void {
    const { x, y, width, height } = this.area;
    if (scale !== this.scale || area.x !== x || area.y !== y || area.width !== width || area.height !== height) {
      this.sprites.clear();
      this.latest.clear();
    }
    this.scale = scale;
    this.area = area;
  }

  draw(g: Context, key: string, { x, y, width, height }: Rect, paint: (g: Context) => void): void {
    let sprite = this.sprites.get(key);
    if (!sprite) {
      sprite = document.createElement("canvas");
      this.paint(sprite, { x, y, width, height }, paint);
      this.sprites.set(key, sprite);
    }
    this.copy(g, sprite, { x, y, width, height });
  }

  /** Per ciò che cambia ogni tanto, come i contatori: tiene solo l'ultima versione. Il riquadro è nelle coordinate della scena. */
  drawLatest(g: Context, slot: string, key: string, rect: Rect, paint: (g: Context) => void): void {
    const { scale, area } = this;
    // Sui pixel interi dello schermo, altrimenti i testi si sfocano.
    const snap = (value: number, from: number) => from + Math.round((value - from) * scale) / scale;
    const [x, y] = [snap(rect.x, area.x), snap(rect.y, area.y)];
    const box = { x, y, width: snap(rect.x + rect.width, area.x) - x, height: snap(rect.y + rect.height, area.y) - y };
    let entry = this.latest.get(slot);
    if (entry?.key !== key) {
      entry = { key, sprite: entry?.sprite ?? document.createElement("canvas") };
      this.paint(entry.sprite, box, paint);
      this.latest.set(slot, entry);
    }
    this.copy(g, entry.sprite, box);
  }

  /**
   * Se il riquadro cade sui pixel interi li copia uno a uno. Con le coordinate della scena basta un errore di
   * arrotondamento perché il browser ricalcoli ogni pixel, e gli sfondi grandi quanto lo schermo costerebbero il triplo.
   */
  private copy(g: Context, sprite: HTMLCanvasElement, { x, y, width, height }: Rect): void {
    const { a, b, c, d, e, f } = g.getTransform();
    const [left, top] = [a * x + e, d * y + f];
    const whole = (value: number, target: number) => Math.abs(value - target) < 0.01;
    if (b === 0 && c === 0 && whole(left, Math.round(left)) && whole(top, Math.round(top))
      && whole(a * width, sprite.width) && whole(d * height, sprite.height)) {
      g.save();
      g.setTransform(1, 0, 0, 1, Math.round(left), Math.round(top));
      g.drawImage(sprite, 0, 0);
      g.restore();
    } else g.drawImage(sprite, x, y, width, height);
  }

  private paint(sprite: HTMLCanvasElement, { x, y, width, height }: Rect, paint: (g: Context) => void): void {
    // Assegnare le misure svuota anche il canvas.
    sprite.width = Math.max(1, Math.round(width * this.scale));
    sprite.height = Math.max(1, Math.round(height * this.scale));
    const context = sprite.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.scale(sprite.width / width, sprite.height / height);
    context.translate(-x, -y);
    paint(context);
  }
}
