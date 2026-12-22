import { Reader } from "./reader.ts";

const NAMES: Record<number, string> = {
  0x04: "NextFrame", 0x05: "PrevFrame", 0x06: "Play", 0x07: "Stop", 0x08: "ToggleQuality", 0x09: "StopSounds",
  0x0a: "Add", 0x0b: "Subtract", 0x0c: "Multiply", 0x0d: "Divide", 0x0e: "Equals", 0x0f: "Less",
  0x10: "And", 0x11: "Or", 0x12: "Not", 0x13: "StringEquals", 0x14: "StringLength", 0x15: "StringExtract",
  0x17: "Pop", 0x18: "ToInteger", 0x1c: "GetVariable", 0x1d: "SetVariable", 0x20: "SetTarget2",
  0x21: "StringAdd", 0x22: "GetProperty", 0x23: "SetProperty", 0x24: "CloneSprite", 0x25: "RemoveSprite",
  0x26: "Trace", 0x27: "StartDrag", 0x28: "EndDrag", 0x29: "StringLess", 0x30: "RandomNumber",
  0x31: "MBStringLength", 0x32: "CharToAscii", 0x33: "AsciiToChar", 0x34: "GetTime", 0x35: "MBStringExtract",
  0x36: "MBCharToAscii", 0x37: "MBAsciiToChar", 0x3a: "Delete", 0x3b: "Delete2", 0x3c: "DefineLocal",
  0x3d: "CallFunction", 0x3e: "Return", 0x3f: "Modulo", 0x40: "NewObject", 0x41: "DefineLocal2",
  0x42: "InitArray", 0x43: "InitObject", 0x44: "TypeOf", 0x45: "TargetPath", 0x46: "Enumerate", 0x47: "Add2",
  0x48: "Less2", 0x49: "Equals2", 0x4a: "ToNumber", 0x4b: "ToString", 0x4c: "PushDuplicate", 0x4d: "StackSwap",
  0x4e: "GetMember", 0x4f: "SetMember", 0x50: "Increment", 0x51: "Decrement", 0x52: "CallMethod",
  0x53: "NewMethod", 0x60: "BitAnd", 0x61: "BitOr", 0x62: "BitXor", 0x63: "BitLShift", 0x64: "BitRShift",
  0x65: "BitURShift", 0x81: "GotoFrame", 0x83: "GetURL", 0x87: "StoreRegister", 0x88: "ConstantPool",
  0x8a: "WaitForFrame", 0x8b: "SetTarget", 0x8c: "GoToLabel", 0x8d: "WaitForFrame2", 0x94: "With",
  0x96: "Push", 0x99: "Jump", 0x9a: "GetURL2", 0x9b: "DefineFunction", 0x9d: "If", 0x9e: "Call", 0x9f: "GotoFrame2",
};

export type Value = string | number | boolean | null | { undefined: true } | { register: number };
/** `at` è la posizione nel blocco; `to` la destinazione di un salto. */
export interface Instruction { at: number; op: string; args?: Value[]; to?: number }

export function disassemble(code: Buffer): Instruction[] {
  const r = new Reader(code);
  const out: Instruction[] = [];
  let pool: string[] = [];
  const constant = (i: number): string => {
    const value = pool[i];
    if (value === undefined) throw new Error(`Costante ${i} inesistente`);
    return value;
  };
  while (r.pos < r.end) {
    const at = r.pos;
    const opcode = r.u8();
    if (opcode === 0) return out;
    const op = NAMES[opcode];
    if (!op) throw new Error(`Istruzione 0x${opcode.toString(16)} non gestita`);
    if (opcode < 0x80) {
      out.push({ at, op });
      continue;
    }
    const length = r.u16();
    const body = new Reader(code, r.pos, r.pos + length);
    r.bytes(length);
    switch (op) {
      case "ConstantPool":
        pool = Array.from({ length: body.u16() }, () => body.string());
        break;
      case "Push": {
        const args: Value[] = [];
        while (body.pos < body.end) args.push(readValue(body, constant));
        out.push({ at, op, args });
        break;
      }
      case "Jump":
      case "If":
        out.push({ at, op, to: r.pos + body.s16() });
        break;
      case "GotoFrame":
      case "WaitForFrame":
        out.push({ at, op, args: op === "GotoFrame" ? [body.u16()] : [body.u16(), body.u8()] });
        break;
      case "GetURL":
        out.push({ at, op, args: [body.string(), body.string()] });
        break;
      case "SetTarget":
      case "GoToLabel":
        out.push({ at, op, args: [body.string()] });
        break;
      case "GetURL2":
      case "GotoFrame2":
      case "StoreRegister":
      case "WaitForFrame2":
        out.push({ at, op, args: [body.u8()] });
        break;
      case "Call":
        out.push({ at, op });
        break;
      default:
        throw new Error(`Argomenti di ${op} non gestiti`);
    }
    if (body.pos !== body.end) throw new Error(`Byte in eccesso in ${op}`);
  }
  return out;
}

function readValue(r: Reader, constant: (i: number) => string): Value {
  const type = r.u8();
  switch (type) {
    case 0: return r.string();
    case 1: return r.bytes(4).readFloatLE();
    case 2: return null;
    case 3: return { undefined: true };
    case 4: return { register: r.u8() };
    case 5: return r.u8() !== 0;
    case 6: {
      // I double hanno le due metà da 32 bit scambiate.
      const raw = r.bytes(8);
      return Buffer.concat([raw.subarray(4), raw.subarray(0, 4)]).readDoubleLE();
    }
    case 7: return r.bytes(4).readInt32LE();
    case 8: return constant(r.u8());
    case 9: return constant(r.u16());
    default: throw new Error(`Valore Push di tipo ${type} non gestito`);
  }
}
