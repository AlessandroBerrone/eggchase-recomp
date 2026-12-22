import { crc32, deflateSync } from "node:zlib";

/**
 * Gli SWF antichi separano tabelle e immagine con coppie EOI/SOI spurie.
 * Restituisce un JPEG standard, senza ricomprimere nulla, con le sue dimensioni.
 */
export function normalizeJpeg(data: Buffer): { jpeg: Buffer; width: number; height: number } {
  const parts: Buffer[] = [Buffer.from([0xff, 0xd8])];
  let width = 0, height = 0, pos = 0;
  while (pos + 1 < data.length) {
    if (data[pos] !== 0xff) throw new Error(`JPEG non valido a ${pos}`);
    const marker = data[pos + 1]!;
    if (marker === 0xd8 || marker === 0xd9) {
      pos += 2;
      continue;
    }
    if (marker === 0xff) {
      pos++;
      continue;
    }
    if (marker === 0xda) {
      parts.push(data.subarray(pos));
      if (width === 0) throw new Error("JPEG senza dimensioni");
      return { jpeg: Buffer.concat(parts), width, height };
    }
    const length = data.readUInt16BE(pos + 2);
    if (marker >= 0xc0 && marker <= 0xc2) {
      height = data.readUInt16BE(pos + 5);
      width = data.readUInt16BE(pos + 7);
    }
    parts.push(data.subarray(pos, pos + 2 + length));
    pos += 2 + length;
  }
  throw new Error("JPEG senza dati immagine");
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** PNG in scala di grigi a 8 bit, usato per i canali alfa. */
export function grayPng(pixels: Buffer, width: number, height: number): Buffer {
  if (pixels.length !== width * height) throw new Error("Dimensioni del canale alfa errate");
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) pixels.copy(rows, y * (width + 1) + 1, y * width, (y + 1) * width);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
