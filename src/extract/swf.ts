import { inflateSync } from "node:zlib";
import { disassemble, type Instruction } from "./actions.ts";
import { grayPng, normalizeJpeg } from "./bitmap.ts";
import { Reader, type ColorTransform, type Matrix, type Rect, type Rgba } from "./reader.ts";
import { readGlyph, readShapeWithStyle, type ShapePath } from "./shape.ts";

export interface Place {
  op: "place"; depth: number; move: boolean; character?: number; matrix?: Matrix;
  color?: ColorTransform; ratio?: number; name?: string; clipDepth?: number;
}
export interface Remove { op: "remove"; depth: number }
export interface Frame { label?: string; display: (Place | Remove)[]; actions: Instruction[][] }

export interface TextRun {
  font: number; height: number; color: Rgba; x: number; y: number; glyphs: { index: number; advance: number }[];
}
export type Character =
  | { type: "bitmap"; width: number; height: number; image: string; alpha?: string }
  | { type: "shape"; bounds: Rect; paths: ShapePath[] }
  | { type: "font"; name: string; bold: boolean; italic: boolean; ascent?: number; descent?: number; leading?: number;
      kerning?: { pair: string; adjust: number }[]; glyphs: { char?: string; advance?: number; d: string }[] }
  | { type: "text"; bounds: Rect; matrix: Matrix; runs: TextRun[] }
  | { type: "edit"; bounds: Rect; variable: string; text?: string; font?: number; height?: number; color?: Rgba;
      maxLength?: number; layout?: { align: number; left: number; right: number; indent: number; leading: number };
      wordWrap: boolean; multiline: boolean; password: boolean; readOnly: boolean; selectable: boolean;
      border: boolean; html: boolean; outlines: boolean }
  | { type: "button"; trackAsMenu: boolean; records: { states: string[]; character: number; depth: number; matrix: Matrix; color: ColorTransform }[];
      actions: { conditions: number; code: Instruction[] }[] }
  | { type: "sound"; file: string; rate: number; stereo: boolean; samples: number; seek: number }
  | { type: "sprite"; frames: Frame[] };

export interface Movie {
  version: number; frameRate: number; bounds: Rect; background: Rgba;
  exports: Record<string, number>;
  characters: Record<string, Character>;
  frames: Frame[];
}
export interface Extraction { movie: Movie; files: Map<string, Buffer> }

/** Decodifica il filmato. Un tag sconosciuto è un errore: nulla va perso in silenzio. */
export function extractSwf(swf: Buffer): Extraction {
  const r = new Reader(swf);
  const signature = r.bytes(3).toString("latin1");
  if (signature !== "FWS") throw new Error(`Firma SWF ${signature} non gestita`);
  const version = r.u8();
  if (r.u32() !== swf.length) throw new Error("Lunghezza dichiarata dell'SWF errata");
  const bounds = r.rect();
  const frameRate = r.u16() / 256;
  const frameCount = r.u16();

  const files = new Map<string, Buffer>();
  const movie: Movie = { version, frameRate, bounds, background: [255, 255, 255, 255], exports: {}, characters: {}, frames: [] };
  let jpegTables = Buffer.alloc(0);

  const define = (id: number, character: Character) => {
    if (movie.characters[id]) throw new Error(`Elemento ${id} definito due volte`);
    movie.characters[id] = character;
  };
  const defineJpeg = (id: number, data: Buffer, alpha?: Buffer) => {
    const { jpeg, width, height } = normalizeJpeg(data);
    const image = `images/${id}.jpg`;
    files.set(image, jpeg);
    if (!alpha) return define(id, { type: "bitmap", width, height, image });
    const mask = `images/${id}.alpha.png`;
    files.set(mask, grayPng(inflateSync(alpha), width, height));
    define(id, { type: "bitmap", width, height, image, alpha: mask });
  };

  const timeline = (t: Reader, expected: number): Frame[] => {
    const frames: Frame[] = [];
    let frame: Frame = { display: [], actions: [] };
    for (;;) {
      const header = t.u16();
      const code = header >> 6;
      const short = header & 0x3f;
      const length = short === 0x3f ? t.u32() : short;
      const b = new Reader(t.data, t.pos, t.pos + length);
      t.bytes(length);
      switch (code) {
        case 0: // End
          if (frames.length !== expected) throw new Error(`Attesi ${expected} fotogrammi, trovati ${frames.length}`);
          if (frame.display.length || frame.actions.length) throw new Error("Contenuto dopo l'ultimo fotogramma");
          return frames;
        case 1: // ShowFrame
          frames.push(frame);
          frame = { display: [], actions: [] };
          break;
        case 2: case 22: case 32: { // DefineShape, 2, 3
          const id = b.u16();
          const rect = b.rect();
          define(id, { type: "shape", bounds: rect, paths: readShapeWithStyle(b, code === 2 ? 1 : code === 22 ? 2 : 3) });
          break;
        }
        case 6: // DefineBits
          defineJpeg(b.u16(), Buffer.concat([jpegTables, b.rest()]));
          break;
        case 8: // JPEGTables
          jpegTables = Buffer.from(b.rest());
          break;
        case 9: // SetBackgroundColor
          movie.background = b.rgb();
          break;
        case 10: define(b.u16(), readFont1(b)); break;
        case 11: define(b.u16(), readText(b)); break;
        case 12: // DoAction
          frame.actions.push(disassemble(b.rest()));
          break;
        case 13: readFontInfo(b, movie.characters); break;
        case 14: { // DefineSound
          const id = b.u16();
          const flags = b.u8();
          if (flags >> 4 !== 2) throw new Error("Suono non MP3");
          const samples = b.u32();
          const seek = b.s16();
          const file = `sounds/${id}.mp3`;
          files.set(file, b.rest());
          define(id, { type: "sound", file, rate: 5512.5 * 2 ** ((flags >> 2) & 3), stereo: (flags & 1) === 1, samples, seek });
          break;
        }
        case 24: b.rest(); break; // Protect: riguarda solo l'editor Flash
        case 26: frame.display.push(readPlace(b)); break;
        case 28: frame.display.push({ op: "remove", depth: b.u16() }); break;
        case 34: define(b.u16(), readButton(b)); break;
        case 35: { // DefineBitsJPEG3
          const id = b.u16();
          const jpeg = b.bytes(b.u32());
          defineJpeg(id, jpeg, b.rest());
          break;
        }
        case 37: define(b.u16(), readEdit(b)); break;
        case 39: { // DefineSprite
          const id = b.u16();
          define(id, { type: "sprite", frames: timeline(b, b.u16()) });
          break;
        }
        case 43: frame.label = b.string(); break;
        case 45: // SoundStreamHead2: ammesso solo se non annuncia audio
          b.u16();
          if (b.u16() !== 0) throw new Error("Audio in streaming non gestito");
          b.rest();
          break;
        case 48: define(b.u16(), readFont2(b)); break;
        case 56: // ExportAssets
          for (let n = b.u16(); n > 0; n--) {
            const id = b.u16();
            movie.exports[b.string()] = id;
          }
          break;
        default:
          throw new Error(`Tag SWF ${code} non gestito`);
      }
      b.align();
      if (b.pos !== b.end) throw new Error(`Tag ${code}: ${b.end - b.pos} byte non letti`);
    }
  };

  movie.frames = timeline(r, frameCount);
  if (r.pos !== r.end) throw new Error("Byte dopo la fine del filmato");
  return { movie, files };
}

function readPlace(b: Reader): Place {
  const flags = b.u8();
  if (flags & 0x80) throw new Error("Eventi di clip non gestiti");
  const place: Place = { op: "place", depth: b.u16(), move: (flags & 1) !== 0 };
  if (flags & 2) place.character = b.u16();
  if (flags & 4) place.matrix = b.matrix();
  if (flags & 8) place.color = b.colorTransform();
  if (flags & 16) place.ratio = b.u16();
  if (flags & 32) place.name = b.string();
  if (flags & 64) place.clipDepth = b.u16();
  return place;
}

function readButton(b: Reader): Character {
  const trackAsMenu = (b.u8() & 1) !== 0;
  const offsetAt = b.pos;
  const offset = b.u16();
  const records = [];
  for (let flags = b.u8(); flags !== 0; flags = b.u8()) {
    const states = ["up", "over", "down", "hit"].filter((_, i) => flags & (1 << i));
    records.push({ states, character: b.u16(), depth: b.u16(), matrix: b.matrix(), color: b.colorTransform() });
  }
  const actions = [];
  if (offset !== 0) {
    if (b.pos !== offsetAt + offset) throw new Error("Azioni del pulsante fuori posto");
    for (let more = true; more;) {
      const start = b.pos;
      const size = b.u16();
      more = size !== 0;
      const conditions = b.u16();
      actions.push({ conditions, code: disassemble(more ? b.bytes(size - (b.pos - start)) : b.rest()) });
    }
  }
  return { type: "button", trackAsMenu, records, actions };
}

function readText(b: Reader): Character {
  const bounds = b.rect();
  const matrix = b.matrix();
  const glyphBits = b.u8();
  const advanceBits = b.u8();
  const runs: TextRun[] = [];
  let font = 0, height = 0, x = 0, y = 0;
  let color: Rgba = [0, 0, 0, 255];
  for (let flags = b.u8(); flags !== 0; flags = b.u8()) {
    if (flags & 8) font = b.u16();
    if (flags & 4) color = b.rgb();
    if (flags & 1) x = b.s16();
    if (flags & 2) y = b.s16();
    if (flags & 8) height = b.u16();
    const count = b.u8();
    const glyphs = Array.from({ length: count }, () => ({ index: b.ub(glyphBits), advance: b.sb(advanceBits) }));
    b.align();
    runs.push({ font, height, color, x, y, glyphs });
    x += glyphs.reduce((sum, g) => sum + g.advance, 0);
  }
  return { type: "text", bounds, matrix, runs };
}

function readEdit(b: Reader): Character {
  const bounds = b.rect();
  const f1 = b.u8();
  const f2 = b.u8();
  if (f2 & 0x80) throw new Error("Classe di font non gestita");
  const font = f1 & 0x01 ? b.u16() : undefined;
  const height = f1 & 0x01 ? b.u16() : undefined;
  const color = f1 & 0x04 ? b.rgba() : undefined;
  const maxLength = f1 & 0x02 ? b.u16() : undefined;
  const layout = f2 & 0x20
    ? { align: b.u8(), left: b.u16(), right: b.u16(), indent: b.u16(), leading: b.s16() }
    : undefined;
  const variable = b.string();
  const text = f1 & 0x80 ? b.string() : undefined;
  return {
    type: "edit", bounds, variable, text, font, height, color, maxLength, layout,
    wordWrap: (f1 & 0x40) !== 0, multiline: (f1 & 0x20) !== 0, password: (f1 & 0x10) !== 0, readOnly: (f1 & 0x08) !== 0,
    selectable: (f2 & 0x10) === 0, border: (f2 & 0x08) !== 0, html: (f2 & 0x02) !== 0, outlines: (f2 & 0x01) !== 0,
  };
}

function readFont1(b: Reader): Character {
  const base = b.pos;
  const first = b.u16();
  const offsets = [first, ...Array.from({ length: first / 2 - 1 }, () => b.u16())];
  const glyphs = offsets.map((offset) => {
    b.pos = base + offset;
    return { d: readGlyph(b) };
  });
  return { type: "font", name: "", bold: false, italic: false, glyphs };
}

function readFontInfo(b: Reader, characters: Record<string, Character>): void {
  const font = characters[b.u16()];
  if (font?.type !== "font") throw new Error("DefineFontInfo senza font");
  font.name = b.bytes(b.u8()).toString("latin1");
  const flags = b.u8();
  font.italic = (flags & 4) !== 0;
  font.bold = (flags & 2) !== 0;
  for (const glyph of font.glyphs) glyph.char = String.fromCharCode(flags & 1 ? b.u16() : b.u8());
}

function readFont2(b: Reader): Character {
  const flags = b.u8();
  b.u8(); // lingua
  const name = b.bytes(b.u8()).toString("latin1");
  const count = b.u16();
  const base = b.pos;
  const offset = () => (flags & 0x08 ? b.u32() : b.u16());
  const offsets = Array.from({ length: count }, offset);
  const codes = offset();
  const glyphs: { char?: string; advance?: number; d: string }[] = offsets.map((at) => {
    b.pos = base + at;
    return { d: readGlyph(b) };
  });
  b.pos = base + codes;
  for (const glyph of glyphs) glyph.char = String.fromCharCode(flags & 0x04 ? b.u16() : b.u8());
  const font: Character = { type: "font", name, bold: (flags & 1) !== 0, italic: (flags & 2) !== 0, glyphs };
  if (flags & 0x80) {
    font.ascent = b.s16();
    font.descent = b.s16();
    font.leading = b.s16();
    for (const glyph of glyphs) glyph.advance = b.s16();
    for (let i = 0; i < count; i++) b.rect();
    const code = () => String.fromCharCode(flags & 0x04 ? b.u16() : b.u8());
    font.kerning = Array.from({ length: b.u16() }, () => ({ pair: code() + code(), adjust: b.s16() }));
  }
  return font;
}
