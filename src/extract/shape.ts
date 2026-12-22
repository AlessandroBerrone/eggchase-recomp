import type { Matrix, Reader, Rgba } from "./reader.ts";

export type Fill =
  | { type: "solid"; color: Rgba }
  | { type: "linear" | "radial"; matrix: Matrix; stops: { ratio: number; color: Rgba }[] }
  | { type: "bitmap"; bitmap: number; repeat: boolean; matrix: Matrix };

export interface Line { width: number; color: Rgba }

/** Tracciati in sintassi SVG, coordinate in twip; i riempimenti usano la regola even-odd. */
export interface ShapePath { d: string; fill?: Fill; line?: Line }

/** Un bitmap assente (id 65535) non disegna nulla. */
const NO_BITMAP = 0xffff;

type Point = [number, number];
interface Edge { from: Point; control?: Point; to: Point }

const reverse = (e: Edge): Edge => ({ from: e.to, control: e.control, to: e.from });
const key = (p: Point): string => `${p[0]},${p[1]}`;

/** Concatena gli spigoli in contorni e li scrive come tracciato SVG. */
export function edgesToPath(edges: Edge[]): string {
  const byStart = new Map<string, number[]>();
  edges.forEach((edge, i) => {
    const list = byStart.get(key(edge.from));
    if (list) list.push(i);
    else byStart.set(key(edge.from), [i]);
  });
  const used = new Array<boolean>(edges.length).fill(false);
  let d = "";
  for (let i = 0; i < edges.length; i++) {
    if (used[i]) continue;
    const start = edges[i]!.from;
    d += `M${start[0]} ${start[1]}`;
    let next: number | undefined = i;
    while (next !== undefined) {
      used[next] = true;
      const edge: Edge = edges[next]!;
      d += edge.control
        ? `Q${edge.control[0]} ${edge.control[1]} ${edge.to[0]} ${edge.to[1]}`
        : `L${edge.to[0]} ${edge.to[1]}`;
      if (key(edge.to) === key(start)) {
        d += "Z";
        break;
      }
      next = byStart.get(key(edge.to))?.find((j) => !used[j]);
    }
  }
  return d;
}

function readFill(r: Reader, alpha: boolean): Fill | undefined {
  const color = () => (alpha ? r.rgba() : r.rgb());
  const type = r.u8();
  if (type === 0x00) return { type: "solid", color: color() };
  if (type === 0x10 || type === 0x12) {
    const matrix = r.matrix();
    const stops = Array.from({ length: r.u8() }, () => ({ ratio: r.u8(), color: color() }));
    return { type: type === 0x10 ? "linear" : "radial", matrix, stops };
  }
  if (type === 0x40 || type === 0x41) {
    const bitmap = r.u16();
    const matrix = r.matrix();
    return bitmap === NO_BITMAP ? undefined : { type: "bitmap", bitmap, repeat: type === 0x40, matrix };
  }
  throw new Error(`Riempimento 0x${type.toString(16)} non gestito`);
}

function readCount(r: Reader, extended: boolean): number {
  const n = r.u8();
  return n === 0xff && extended ? r.u16() : n;
}

/** Legge SHAPEWITHSTYLE. version: 1, 2 o 3, come DefineShape. */
export function readShapeWithStyle(r: Reader, version: 1 | 2 | 3): ShapePath[] {
  const readStyles = () => ({
    fills: Array.from({ length: readCount(r, version > 1) }, () => readFill(r, version === 3)),
    lines: Array.from({ length: readCount(r, version > 1) }, () => ({
      width: r.u16(),
      color: version === 3 ? r.rgba() : r.rgb(),
    })),
  });
  return readRecords(r, readStyles(), version > 1 ? readStyles : undefined);
}

/** Legge SHAPE, usata per i glifi: un solo riempimento, il cui colore lo decide il testo. */
export function readGlyph(r: Reader): string {
  const solid: Fill = { type: "solid", color: [0, 0, 0, 255] };
  return readRecords(r, { fills: [solid], lines: [] }).map((p) => p.d).join("");
}

interface Styles { fills: (Fill | undefined)[]; lines: Line[] }

function readRecords(r: Reader, initial: Styles, readStyles?: () => Styles): ShapePath[] {
  r.align();
  let fillBits = r.ub(4);
  let lineBits = r.ub(4);
  let styles = initial;
  let fillEdges = new Map<number, Edge[]>();
  let lineEdges = new Map<number, Edge[]>();
  let fill0 = 0, fill1 = 0, line = 0, x = 0, y = 0;
  const paths: ShapePath[] = [];

  const add = (map: Map<number, Edge[]>, style: number, edge: Edge) => {
    if (style === 0) return;
    const list = map.get(style);
    if (list) list.push(edge);
    else map.set(style, [edge]);
  };
  const flush = () => {
    styles.fills.forEach((fill, i) => {
      const edges = fillEdges.get(i + 1);
      if (fill && edges) paths.push({ d: edgesToPath(edges), fill });
    });
    styles.lines.forEach((style, i) => {
      const edges = lineEdges.get(i + 1);
      if (edges) paths.push({ d: edgesToPath(edges), line: style });
    });
    fillEdges = new Map();
    lineEdges = new Map();
  };

  for (;;) {
    if (!r.flag()) {
      const flags = r.ub(5);
      if (flags === 0) break;
      if (flags & 1) {
        const n = r.ub(5);
        x = r.sb(n);
        y = r.sb(n);
      }
      if (flags & 2) fill0 = r.ub(fillBits);
      if (flags & 4) fill1 = r.ub(fillBits);
      if (flags & 8) line = r.ub(lineBits);
      if (flags & 16) {
        if (!readStyles) throw new Error("Nuovi stili in una forma che non li ammette");
        flush();
        styles = readStyles();
        r.align();
        fillBits = r.ub(4);
        lineBits = r.ub(4);
      }
      continue;
    }
    const from: Point = [x, y];
    let control: Point | undefined;
    if (r.flag()) {
      const n = r.ub(4) + 2;
      if (r.flag()) {
        x += r.sb(n);
        y += r.sb(n);
      } else if (r.flag()) {
        y += r.sb(n);
      } else {
        x += r.sb(n);
      }
    } else {
      const n = r.ub(4) + 2;
      x += r.sb(n);
      y += r.sb(n);
      control = [x, y];
      x += r.sb(n);
      y += r.sb(n);
    }
    const edge: Edge = { from, control, to: [x, y] };
    add(fillEdges, fill1, edge);
    add(fillEdges, fill0, reverse(edge));
    add(lineEdges, line, edge);
  }
  r.align();
  flush();
  return paths;
}
