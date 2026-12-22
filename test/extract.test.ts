import assert from "node:assert/strict";
import { test } from "node:test";
import { inflateSync } from "node:zlib";
import { disassemble } from "../src/extract/actions.ts";
import { grayPng, normalizeJpeg } from "../src/extract/bitmap.ts";
import { swfFromProjector } from "../src/extract/projector.ts";
import { Reader } from "../src/extract/reader.ts";
import { edgesToPath } from "../src/extract/shape.ts";
import { extractSwf } from "../src/extract/swf.ts";

const hex = (s: string) => Buffer.from(s.replaceAll(" ", ""), "hex");

/** SWF minimo: 1 x 1 twip, 25 fps, con i tag dati. */
function swf(frames: number, tags: string): Buffer {
  const body = hex(`00 0019 ${frames.toString(16).padStart(2, "0")}00 ${tags}`);
  const head = Buffer.from("FWS\x05\0\0\0\0", "latin1");
  head.writeUInt32LE(head.length + body.length, 4);
  return Buffer.concat([head, body]);
}

test("projector: isola il filmato con la firma finale", () => {
  const movie = swf(0, "0000");
  const footer = hex("563412fa 00000000");
  footer.writeUInt32LE(movie.length, 4);
  assert.deepEqual(swfFromProjector(Buffer.concat([Buffer.from("lettore"), movie, footer])), movie);
  assert.throws(() => swfFromProjector(Buffer.from("un file qualsiasi")), /firma finale/);
});

test("lettore: numeri con segno, matrici e colori", () => {
  assert.equal(new Reader(hex("80")).sb(1), -1);
  assert.equal(new Reader(hex("70")).sb(3), 3);
  // Solo traslazione: 0 | 0 | 00100 | 0101 | 1110
  assert.deepEqual(new Reader(hex("08bc")).matrix(), [1, 0, 0, 1, 5, -2]);
  assert.throws(() => new Reader(hex("00")).u16(), RangeError);
});

test("tracciati: gli spigoli sparsi formano un contorno chiuso", () => {
  const d = edgesToPath([
    { from: [0, 0], to: [10, 0] },
    { from: [10, 10], to: [0, 0] },
    { from: [10, 0], control: [12, 5], to: [10, 10] },
  ]);
  assert.equal(d, "M0 0L10 0Q12 5 10 10L0 0Z");
});

test("script: costanti, double e salti", () => {
  const code = disassemble(hex("88 0500 0100 6162 00  96 0200 08 00  96 0900 06 0000f03f 00000000  99 0200 0300  06 07 00"));
  assert.deepEqual(code, [
    { at: 8, op: "Push", args: ["ab"] },
    { at: 13, op: "Push", args: [1] },
    { at: 25, op: "Jump", to: 33 },
    { at: 30, op: "Play" },
    { at: 31, op: "Stop" },
  ]);
  assert.throws(() => disassemble(hex("ff 0000")), /non gestita/);
});

test("JPEG: rimuove le coppie EOI/SOI spurie", () => {
  const sof = "ffc0 000b 08 0002 0003 01 011100";
  const { jpeg, width, height } = normalizeJpeg(hex(`ffd8 ffd9 ffd8 ${sof} ffda 0002 aa ffd9`));
  assert.deepEqual([width, height], [3, 2]);
  assert.deepEqual(jpeg, hex(`ffd8 ${sof} ffda 0002 aa ffd9`));
});

test("PNG: conserva i valori dell'alfa", () => {
  const png = grayPng(Buffer.from([1, 2, 3, 4]), 2, 2);
  const at = png.indexOf("IDAT");
  assert.deepEqual([...inflateSync(png.subarray(at + 4))], [0, 1, 2, 0, 3, 4]);
});

test("filmato: separa i fotogrammi e rifiuta i tag sconosciuti", () => {
  // DoAction(Stop), ShowFrame, ShowFrame, End
  const { movie } = extractSwf(swf(2, "0203 0700  4000 4000 0000"));
  assert.equal(movie.frameRate, 25);
  assert.deepEqual(movie.frames, [{ display: [], actions: [[{ at: 0, op: "Stop" }]] }, { display: [], actions: [] }]);
  assert.throws(() => extractSwf(swf(1, "c03f 4000 0000")), /Tag SWF 255 non gestito/);
  assert.throws(() => extractSwf(swf(2, "4000 0000")), /Attesi 2 fotogrammi/);
});
