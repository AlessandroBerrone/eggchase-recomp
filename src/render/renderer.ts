import type { ColorTransform, Matrix, Rect, Rgba } from "../extract/reader.ts";
import type { Character, Frame, Place } from "../extract/swf.ts";
import { ENGLISH, type Line, type Translation } from "./english.ts";
import type { Library } from "./library.ts";
import type { ClipState, Stage } from "./stage.ts";

const TWIPS = 20;
const EM = 1024;
const PLAIN: ColorTransform = { mul: [1, 1, 1, 1], add: [0, 0, 0, 0] };
/** Margine interno dei campi di testo di Flash: 2 pixel. */
const GUTTER = 40;
/** Arial normale, l'unico font completo dell'originale. */
const TEXT_FONT = 19;

type Placed = Omit<Place, "op" | "move"> & { character: number };
type Context = CanvasRenderingContext2D;
export interface Box { x: number; y: number; width: number; height: number }
const css = ([r, g, b, a]: Rgba) => `rgb(${r} ${g} ${b} / ${a / 255})`;

/** Applica i fotogrammi da 1 a `frame` e restituisce gli elementi presenti, dal fondo alla cima. */
export function displayList(frames: Frame[], frame: number): Placed[] {
  const byDepth = new Map<number, Placed>();
  for (const { display } of frames.slice(0, frame)) {
    for (const change of display) {
      if (change.op === "remove") {
        byDepth.delete(change.depth);
        continue;
      }
      const { op: _, move, ...place } = change;
      const before = move ? byDepth.get(change.depth) : undefined;
      const character = place.character ?? before?.character;
      if (character === undefined) throw new Error(`Nessun elemento alla profondità ${change.depth}`);
      byDepth.set(change.depth, { ...before, ...place, character });
    }
  }
  return [...byDepth.values()].sort((a, b) => a.depth - b.depth);
}

/** Gli elementi a metà strada fra due fotogrammi. Chi appena compare è già al suo posto. */
export function between(from: readonly Placed[], to: readonly Placed[], t: number): Placed[] {
  const mid = (a: number, b: number) => a + (b - a) * t;
  return to.map((placed) => {
    const before = from.find(({ depth, character }) => depth === placed.depth && character === placed.character);
    if (!before) return placed;
    const result = { ...placed };
    if (before.matrix && placed.matrix) result.matrix = placed.matrix.map((value, i) => mid(before.matrix![i]!, value)) as Matrix;
    if (before.color ?? placed.color) {
      const [a, b] = [before.color ?? PLAIN, placed.color ?? PLAIN];
      result.color = { ...b, mul: b.mul.map((value, i) => mid(a.mul[i]!, value)) as ColorTransform["mul"] };
    }
    return result;
  });
}

export class Renderer {
  private readonly library: Library;
  private readonly paths = new Map<string, Path2D>();
  private readonly lists = new Map<string, Placed[]>();

  constructor(library: Library) {
    this.library = library;
  }

  /** Disegna lo stage; il contesto deve già avere la scala da pixel dell'originale a pixel del canvas. */
  draw(context: Context, stage: Stage): void {
    const { bounds, background, frames } = this.library.movie;
    context.save();
    // Fino a SWF 7 Flash non sfuma le immagini. A grandezza naturale si fa lo stesso; ingrandite sarebbero a blocchi.
    context.imageSmoothingEnabled = context.getTransform().a !== 1;
    context.scale(1 / TWIPS, 1 / TWIPS);
    context.beginPath();
    context.rect(0, 0, bounds.xMax, bounds.yMax);
    context.clip();
    if (!stage.depths || stage.depths[0] === 0) {
      context.fillStyle = css(background);
      context.fillRect(0, 0, bounds.xMax, bounds.yMax);
    }
    this.drawFrame(context, stage, "root", frames, stage.frame, stage.tween);
    context.restore();
  }

  /** Quali di questi elementi sono nel fotogramma principale. */
  shown(frame: number, ids: readonly number[]): number[] {
    return this.list("root", this.library.movie.frames, frame).map(({ character }) => character).filter((id) => ids.includes(id));
  }

  /** Numero del pulsante sotto un punto, in pixel dell'originale. */
  buttonAt(context: Context, stage: Stage, x: number, y: number): number | undefined {
    context.save();
    context.resetTransform();
    const button = this.findButton(context, stage, "root", this.library.movie.frames, stage.frame, x * TWIPS, y * TWIPS);
    context.restore();
    return button;
  }

  private findButton(
    context: Context, stage: Stage, owner: string, frames: Frame[], frame: number, x: number, y: number,
  ): number | undefined {
    for (const placed of this.list(owner, frames, frame).toReversed()) {
      const character = this.character(placed.character);
      if (character.type !== "button" && character.type !== "sprite") continue;
      context.save();
      if (placed.matrix) context.transform(...placed.matrix);
      let found: number | undefined;
      if (character.type === "sprite") {
        const state = placed.name ? stage.clips[placed.name] : stage.unnamed[placed.character];
        found = this.findButton(context, stage, String(placed.character), character.frames, state?.frame ?? 1, x, y);
      } else if (character.records.some((record) => {
        if (!record.states.includes("hit")) return false;
        context.save();
        context.transform(...record.matrix);
        const inside = this.contains(context, this.character(record.character), x, y);
        context.restore();
        return inside;
      })) found = placed.character;
      context.restore();
      if (found !== undefined) return found;
    }
    return undefined;
  }

  /** Riquadro di un elemento del fotogramma principale, in pixel dell'originale. Non considera rotazioni. */
  boxOf(id: number, frame: number): Box {
    const placed = this.list("root", this.library.movie.frames, frame).find(({ character }) => character === id);
    if (!placed) throw new Error(`Elemento ${id} assente dal fotogramma ${frame}`);
    const [a, , , d, tx, ty] = placed.matrix ?? [1, 0, 0, 1, 0, 0];
    const { xMin, xMax, yMin, yMax } = this.boundsOf(id);
    return {
      x: (xMin * a + tx) / TWIPS, y: (yMin * d + ty) / TWIPS,
      width: ((xMax - xMin) * a) / TWIPS, height: ((yMax - yMin) * d) / TWIPS,
    };
  }

  private boundsOf(id: number): Rect {
    const character = this.character(id);
    if ("bounds" in character) return character.bounds;
    if (character.type !== "button") throw new Error(`Elemento ${id} senza dimensioni`);
    const hit = character.records.find(({ states }) => states.includes("hit"))!;
    const { xMin, xMax, yMin, yMax } = this.boundsOf(hit.character);
    const [a, , , d, tx, ty] = hit.matrix;
    return { xMin: xMin * a + tx, xMax: xMax * a + tx, yMin: yMin * d + ty, yMax: yMax * d + ty };
  }

  private contains(context: Context, character: Character, x: number, y: number): boolean {
    if (character.type === "shape") {
      return character.paths.some(({ d, fill }) => fill !== undefined && context.isPointInPath(this.path(d), x, y, "evenodd"));
    }
    if (character.type !== "text") return false;
    const { xMin, xMax, yMin, yMax } = character.bounds;
    const area = new Path2D();
    area.rect(xMin, yMin, xMax - xMin, yMax - yMin);
    return context.isPointInPath(area, x, y);
  }

  private character(id: number): Character {
    const character = this.library.movie.characters[id];
    if (!character) throw new Error(`Elemento ${id} inesistente`);
    return character;
  }

  private path(d: string): Path2D {
    let path = this.paths.get(d);
    if (!path) this.paths.set(d, (path = new Path2D(d)));
    return path;
  }

  private list(owner: string, frames: Frame[], frame: number): Placed[] {
    const key = `${owner}:${frame}`;
    let list = this.lists.get(key);
    if (!list) this.lists.set(key, (list = displayList(frames, frame)));
    return list;
  }

  private drawFrame(context: Context, stage: Stage, owner: string, frames: Frame[], frame: number, tween?: number, color?: Rgba, label?: string): void {
    const list = this.list(owner, frames, frame);
    for (const placed of tween === undefined || frame === 1 ? list : between(this.list(owner, frames, frame - 1), list, tween)) {
      if (owner === "root" && stage.depths && (placed.depth < stage.depths[0] || placed.depth >= stage.depths[1])) continue;
      if (owner === "root" && (stage.hidden?.includes(placed.character) || stage.only?.includes(placed.character) === false)) continue;
      const state = (placed.name ? stage.clips[placed.name] : stage.unnamed[placed.character]) ?? {};
      this.drawPlaced(context, stage, placed.character, placed.matrix, placed.color, state, color, label);
    }
  }

  private drawPlaced(
    context: Context, stage: Stage, id: number, matrix: Matrix | undefined, transform: ColorTransform | undefined,
    state: ClipState = {}, inherited?: Rgba, inheritedLabel?: string,
  ): void {
    const alpha = transform?.mul[3] ?? 1;
    if (alpha <= 0) return;
    context.save();
    context.globalAlpha *= alpha;
    if (matrix) {
      const [a, b, c, d, tx, ty] = matrix;
      context.transform(a, b, c, d, state.x === undefined ? tx : Math.round(state.x * TWIPS), ty);
    }
    const color = state.color ?? inherited;
    const label = state.label ?? inheritedLabel;
    const character = this.character(id);
    const translation = stage.texts?.[id] ?? (stage.english ? ENGLISH[id] : undefined);
    if (translation) {
      this.drawTranslation(context, character, translation);
      context.restore();
      return;
    }
    switch (character.type) {
      case "shape":
        if (label === undefined) this.drawShape(context, character);
        else this.drawPoints(context, character, label);
        break;
      case "text": this.drawText(context, character); break;
      case "edit": this.drawField(context, character, stage, color); break;
      case "sprite": this.drawFrame(context, stage, String(id), character.frames, state.frame ?? 1, state.tween, color, label); break;
      case "button": {
        const look = stage.pointed?.button === id ? stage.pointed.state : "up";
        for (const record of character.records) {
          if (record.states.includes(look)) this.drawPlaced(context, stage, record.character, record.matrix, record.color);
        }
        break;
      }
      default: throw new Error(`Elemento ${id} di tipo ${character.type} non disegnabile`);
    }
    context.restore();
  }

  private drawShape(context: Context, shape: Extract<Character, { type: "shape" }>): void {
    for (const { d, fill, line } of shape.paths) {
      const path = this.path(d);
      if (line) {
        // Una linea non scende mai sotto un pixel dello schermo.
        const { a, b } = context.getTransform();
        context.lineWidth = Math.max(line.width, 1 / Math.hypot(a, b));
        context.lineCap = context.lineJoin = "round";
        context.strokeStyle = css(line.color);
        context.stroke(path);
      } else if (fill?.type === "solid") {
        context.fillStyle = css(fill.color);
        context.fill(path, "evenodd");
      } else if (fill?.type === "bitmap") {
        const bitmap = this.library.bitmaps.get(fill.bitmap);
        if (!bitmap) throw new Error(`Immagine ${fill.bitmap} inesistente`);
        // drawImage, non un motivo ripetuto: ingrandito, quello porta una riga del bordo opposto sul bordo dell'immagine.
        context.save();
        context.clip(path, "evenodd");
        // Il cesto cade a metà esatta fra due pixel: un soffio verso destra sceglie lo stesso pixel dell'originale.
        context.translate(0.1, 0);
        context.transform(...fill.matrix);
        context.drawImage(bitmap, 0, 0);
        context.restore();
      } else if (fill) {
        // Flash definisce le sfumature in un quadrato di lato 32768, poi lo deforma.
        context.save();
        context.clip(path, "evenodd");
        context.transform(...fill.matrix);
        const gradient = fill.type === "linear"
          ? context.createLinearGradient(-16384, 0, 16384, 0)
          : context.createRadialGradient(0, 0, 0, 0, 0, 16384);
        for (const { ratio, color } of fill.stops) gradient.addColorStop(ratio / 255, css(color));
        context.fillStyle = gradient;
        context.fillRect(-1e6, -1e6, 2e6, 2e6);
        context.restore();
      }
    }
  }

  /** Un numero che nell'originale non c'è, con l'aspetto e la grandezza di quelli disegnati: giallo, contorno nero e ombra. */
  private drawPoints(context: Context, { bounds }: Extract<Character, { type: "shape" }>, text: string): void {
    const [shadowX, shadowY] = [55, 50];
    const digitHeight = 0.716;
    const y = bounds.yMax - shadowY;
    context.font = `bold ${(bounds.yMax - bounds.yMin - shadowY - TWIPS / 2) / digitHeight}px Arial, Helvetica, sans-serif`;
    context.textAlign = "center";
    context.lineWidth = TWIPS;
    context.lineJoin = "round";
    context.fillStyle = "rgb(0 0 0 / 0.5)";
    context.fillText(text, shadowX, y + shadowY);
    context.fillStyle = "#ff0";
    context.fillText(text, 0, y);
    context.strokeStyle = "#000";
    context.strokeText(text, 0, y);
  }

  private font(id: number): Extract<Character, { type: "font" }> {
    const font = this.character(id);
    if (font.type !== "font") throw new Error(`L'elemento ${id} non è un font`);
    return font;
  }

  private drawGlyph(context: Context, d: string, x: number, y: number, height: number): void {
    context.save();
    context.translate(x, y);
    context.scale(height / EM, height / EM);
    context.fill(this.path(d), "evenodd");
    context.restore();
  }

  private drawTranslation(context: Context, original: Character, { keep, lines, underline }: Translation): void {
    if (keep && original.type === "shape") this.drawShape(context, { ...original, paths: keep.map((i) => original.paths[i]!) });
    let width = 0;
    for (const line of lines) width = line.bold ? this.drawBoldLine(context, line) : this.drawLine(context, line);
    if (!underline) return;
    context.fillStyle = css(underline.color);
    context.fillRect(-width / 2, underline.y, width, TWIPS);
  }

  /** Scrive con il font dell'originale. */
  private drawLine(context: Context, { text, x, y, size, align, color }: Line): number {
    const { glyphs } = this.font(TEXT_FONT);
    const line = [...text].map((char) => glyphs.find((glyph) => glyph.char === char)!);
    const scale = size / EM;
    const width = line.reduce((sum, { advance = 0 }) => sum + advance * scale, 0);
    let at = align === "left" ? x : align === "right" ? x - width : x - width / 2;
    context.fillStyle = css(color);
    for (const { d, advance = 0 } of line) {
      this.drawGlyph(context, d, at, y, size);
      at += advance * scale;
    }
    return width;
  }

  /** Il grassetto dell'originale contiene solo le lettere dei suoi testi: qui serve quello del sistema. */
  private drawBoldLine(context: Context, { text, x, y, size, align, color }: Line): number {
    context.font = `bold ${size}px Arial, Helvetica, sans-serif`;
    context.textAlign = align;
    context.fillStyle = css(color);
    context.fillText(text, x, y);
    return context.measureText(text).width;
  }

  private drawText(context: Context, text: Extract<Character, { type: "text" }>): void {
    context.save();
    context.transform(...text.matrix);
    for (const run of text.runs) {
      const { glyphs } = this.font(run.font);
      context.fillStyle = css(run.color);
      let x = run.x;
      for (const { index, advance } of run.glyphs) {
        this.drawGlyph(context, glyphs[index]!.d, x, run.y, run.height);
        x += advance;
      }
    }
    context.restore();
  }

  private drawField(context: Context, field: Extract<Character, { type: "edit" }>, stage: Stage, color?: Rgba): void {
    const { xMin, xMax, yMin, yMax } = field.bounds;
    if (field.border) this.drawBorder(context, xMin, yMin, xMax, yMax);
    const text = stage.text[field.variable.replace("/:", "")] ?? field.text ?? "";
    if (!text || field.font === undefined || field.height === undefined) return;
    const font = this.font(field.font);
    const scale = field.height / EM;
    const glyphs = [...text].map((char) => font.glyphs.find((glyph) => glyph.char === char)).filter((glyph) => glyph !== undefined);
    const width = glyphs.reduce((sum, glyph) => sum + (glyph.advance ?? 0) * scale, 0);
    const alignRight = field.layout?.align === 1;
    let x = alignRight ? xMax - GUTTER - width : xMin + GUTTER;
    const y = yMin + GUTTER + (font.ascent ?? 0) * scale;
    context.fillStyle = css(color ?? field.color ?? [0, 0, 0, 255]);
    for (const glyph of glyphs) {
      this.drawGlyph(context, glyph.d, x, y, field.height);
      x += (glyph.advance ?? 0) * scale;
    }
  }

  /** Riquadro bianco con bordo nero di un pixel, allineato ai pixel dello schermo come fa Flash. */
  private drawBorder(context: Context, xMin: number, yMin: number, xMax: number, yMax: number): void {
    const transform = context.getTransform();
    const from = transform.transformPoint({ x: xMin, y: yMin });
    const to = transform.transformPoint({ x: xMax, y: yMax });
    const line = Math.max(1, Math.round(transform.a * TWIPS));
    const [left, top] = [Math.floor(from.x), Math.floor(from.y)];
    const [width, height] = [Math.floor(to.x) - left + line, Math.floor(to.y) - top + line];
    context.save();
    context.resetTransform();
    context.fillStyle = "#000";
    context.fillRect(left, top, width, height);
    context.fillStyle = "#fff";
    context.fillRect(left + line, top + line, width - 2 * line, height - 2 * line);
    context.restore();
  }
}
