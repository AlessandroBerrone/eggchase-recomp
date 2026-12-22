import { Reader } from "../../src/extract/reader.ts";

/** Variabili della linea temporale principale lette a ogni osservazione. */
export const VARIABLES = [
  "xpos", "ei_sorte", "mousekorb_xpos", "mousekorbvg_xpos", "zeit", "punkte",
  "st_normal", "st_silber", "st_gold", "st_missed", "st_kacke", "eikaputt", "punkt_1", "punkt_2", "punkt_3",
] as const;

const POPUPS = ["punkt1", "punkt2", "punkt3", "5punkte", "10punkte", "minuspunkte"] as const;
const FALLING = ["ei_fall", "ei_silber_fall", "ei_gold_fall", "kacke"] as const;
const GROUND = ["eikaputt1", "eikaputt2", "kackeboden"] as const;
const HENS = ["huhn1", "huhn2", "huhn3", "huhn4", "huhn5"] as const;

/** Proprietà lette a ogni osservazione: [clip, numero della proprietà], 0 = _x, 4 = _currentframe. */
const X = 0, FRAME = 4;
const PROPERTIES: [string, number][] = [
  ["", FRAME],
  ...[...POPUPS, ...FALLING, ...GROUND].map((clip): [string, number] => [clip, X]),
  ...[...POPUPS, ...FALLING, ...HENS].map((clip): [string, number] => [clip, FRAME]),
];

/** Nomi dei valori di una traccia, dopo l'evento e getTimer. */
export const FIELDS: string[] = [
  ...VARIABLES,
  ...PROPERTIES.map(([clip, property]) => `${clip || "root"}.${property === X ? "x" : "frame"}`),
];

const GET_VARIABLE = 0x1c, STRING_ADD = 0x21, GET_PROPERTY = 0x22, TRACE = 0x26, GET_TIME = 0x34;

function push(value: string): Buffer {
  const text = Buffer.from(`\0${value}\0`, "latin1");
  return Buffer.concat([Buffer.from([0x96, text.length, 0]), text]);
}

function tag(code: number, body: Buffer): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE((code << 6) | 0x3f, 0);
  header.writeUInt32LE(body.length, 2);
  return Buffer.concat([header, body]);
}

/** DoAction che scrive "evento|getTimer|valore|..." con trace(), senza toccare lo stato del gioco. */
function traceTag(event: string): Buffer {
  const code = [push(`${event}|`), Buffer.from([GET_TIME, STRING_ADD])];
  const append = (...read: Buffer[]) => code.push(push("|"), Buffer.from([STRING_ADD]), ...read, Buffer.from([STRING_ADD]));
  for (const name of VARIABLES) append(push(`/:${name}`), Buffer.from([GET_VARIABLE]));
  for (const [clip, property] of PROPERTIES) append(push(`/${clip}`), push(String(property)), Buffer.from([GET_PROPERTY]));
  code.push(Buffer.from([TRACE, 0]));
  return tag(DO_ACTION, Buffer.concat(code));
}

const SHOW_FRAME = 1, DO_ACTION = 12, PLACE_OBJECT_2 = 26, DEFINE_SPRITE = 39;
const OBSERVER_ID = 9000;

/**
 * Clip vuota di due fotogrammi, quindi in ciclo continuo, che osserva il gioco a ogni tick.
 * È la prima clip creata: i suoi script girano dopo quelli delle altre clip e prima di quelli principali.
 */
function observer(): Buffer {
  const frame = Buffer.concat([traceTag("state"), Buffer.from([SHOW_FRAME << 6, 0])]);
  const head = Buffer.alloc(4);
  head.writeUInt16LE(OBSERVER_ID, 0);
  head.writeUInt16LE(2, 2);
  const place = Buffer.alloc(6);
  place[0] = 6; // elemento e matrice, qui l'identità
  place.writeUInt16LE(OBSERVER_ID, 1);
  place.writeUInt16LE(OBSERVER_ID, 3);
  return Buffer.concat([
    tag(DEFINE_SPRITE, Buffer.concat([head, frame, frame, Buffer.alloc(2)])),
    tag(PLACE_OBJECT_2, place),
  ]);
}

/**
 * Copia dell'SWF che annuncia gli eventi del gioco:
 * - `state`, a ogni tick;
 * - `spawn`, fotogramma 102, dopo la scelta dell'oggetto;
 * - `judge`, fotogramma 103, prima di valutare la presa;
 * - `end`, fotogramma 105, la schermata finale.
 */
export function instrument(swf: Buffer): Buffer {
  const r = new Reader(swf, 8);
  r.rect();
  r.bytes(4);
  const out: Buffer[] = [swf.subarray(0, r.pos), observer()];
  let frame = 1;
  let judged = false;
  while (r.pos < r.end) {
    const start = r.pos;
    const header = r.u16();
    const code = header >> 6;
    r.bytes((header & 0x3f) === 0x3f ? r.u32() : header & 0x3f);
    if (frame === 103 && code === DO_ACTION && !judged) {
      out.push(traceTag("judge"));
      judged = true;
    }
    if (code === SHOW_FRAME) {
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
