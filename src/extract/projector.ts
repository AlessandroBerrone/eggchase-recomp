import { createHash } from "node:crypto";

export const ORIGINAL_SHA256 = "5edcfb179713cdf449127f80aa233b077cb95caa5893f7b78b072f2c5c7816d3";

const FOOTER_MAGIC = 0xfa123456;

export function sha256(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

/**
 * Un projector Flash è il lettore seguito dal filmato e da 8 byte:
 * la firma 0xFA123456 e la lunghezza del filmato.
 */
export function swfFromProjector(exe: Buffer): Buffer {
  if (exe.length < 8 || exe.readUInt32LE(exe.length - 8) !== FOOTER_MAGIC) {
    throw new Error("Non è un projector Flash: manca la firma finale");
  }
  const length = exe.readUInt32LE(exe.length - 4);
  const start = exe.length - 8 - length;
  if (start < 0) throw new Error("Projector Flash troncato");
  const swf = exe.subarray(start, start + length);
  if (swf.toString("latin1", 0, 3) !== "FWS") throw new Error("Il filmato incorporato non è un SWF non compresso");
  return swf;
}
