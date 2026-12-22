import { Reader } from "../../src/extract/reader.ts";

/** Variabili del gioco lette a ogni evento, nell'ordine in cui compaiono nella traccia. */
export const VARIABLES = [
  "xpos", "ei_sorte", "mousekorb_xpos", "zeit", "punkte",
  "st_normal", "st_silber", "st_gold", "st_missed", "st_kacke", "eikaputt",
] as const;

const GET_VARIABLE = 0x1c, STRING_ADD = 0x21, TRACE = 0x26, GET_TIME = 0x34;

function push(value: string): Buffer {
  const text = Buffer.from(`\0${value}\0`, "latin1");
  return Buffer.concat([Buffer.from([0x96, text.length, 0]), text]);
}

/** DoAction che scrive "nome|getTimer|variabile|..." con trace(), senza toccare lo stato del gioco. */
function traceTag(event: string): Buffer {
  const code = [push(`${event}|`), Buffer.from([GET_TIME, STRING_ADD])];
  for (const name of VARIABLES) {
    code.push(push("|"), Buffer.from([STRING_ADD]), push(name), Buffer.from([GET_VARIABLE, STRING_ADD]));
  }
  code.push(Buffer.from([TRACE, 0]));
  const body = Buffer.concat(code);
  const header = Buffer.alloc(6);
  header.writeUInt16LE((12 << 6) | 0x3f, 0);
  header.writeUInt32LE(body.length, 2);
  return Buffer.concat([header, body]);
}

/**
 * Copia dell'SWF che annuncia gli eventi del gioco:
 * - `spawn`, fotogramma 102, dopo la scelta dell'oggetto;
 * - `judge`, fotogramma 103, prima di valutare la presa;
 * - `end`, fotogramma 105, la schermata finale.
 */
export function instrument(swf: Buffer): Buffer {
  const r = new Reader(swf, 8);
  r.rect();
  r.bytes(4);
  const out: Buffer[] = [swf.subarray(0, r.pos)];
  let frame = 1;
  let judged = false;
  while (r.pos < r.end) {
    const start = r.pos;
    const header = r.u16();
    const code = header >> 6;
    r.bytes((header & 0x3f) === 0x3f ? r.u32() : header & 0x3f);
    if (frame === 103 && code === 12 && !judged) {
      out.push(traceTag("judge"));
      judged = true;
    }
    if (code === 1) {
      if (frame === 102) out.push(traceTag("spawn"));
      if (frame === 105) out.push(traceTag("end"));
      frame++;
    }
    out.push(swf.subarray(start, r.pos));
  }
  const result = Buffer.concat(out);
  result.writeUInt32LE(result.length, 4);
  return result;
}
