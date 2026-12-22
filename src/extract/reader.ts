export interface Rect { xMin: number; xMax: number; yMin: number; yMax: number }
/** [a, b, c, d, tx, ty], come in canvas.transform(); tx e ty in twip. */
export type Matrix = [number, number, number, number, number, number];
export type Rgba = [number, number, number, number];
export interface ColorTransform { mul: Rgba; add: Rgba }

/** Legge byte little-endian e campi di bit big-endian, come li alterna il formato SWF. */
export class Reader {
  readonly data: Buffer;
  pos: number;
  readonly end: number;
  private bit = 0;

  constructor(data: Buffer, pos = 0, end = data.length) {
    this.data = data;
    this.pos = pos;
    this.end = end;
  }

  align(): void {
    if (this.bit > 0) {
      this.bit = 0;
      this.pos++;
    }
  }

  private take(n: number): number {
    this.align();
    const at = this.pos;
    if (at + n > this.end) throw new RangeError(`Lettura oltre la fine a ${at}`);
    this.pos += n;
    return at;
  }

  u8(): number { return this.data.readUInt8(this.take(1)); }
  u16(): number { return this.data.readUInt16LE(this.take(2)); }
  s16(): number { return this.data.readInt16LE(this.take(2)); }
  u32(): number { return this.data.readUInt32LE(this.take(4)); }
  bytes(n: number): Buffer { const at = this.take(n); return this.data.subarray(at, at + n); }
  rest(): Buffer { this.align(); return this.bytes(this.end - this.pos); }

  string(): string {
    this.align();
    const start = this.pos;
    while (this.u8() !== 0);
    return this.data.toString("latin1", start, this.pos - 1);
  }

  ub(n: number): number {
    let value = 0;
    for (let i = 0; i < n; i++) {
      if (this.pos >= this.end) throw new RangeError(`Lettura oltre la fine a ${this.pos}`);
      value = value * 2 + ((this.data[this.pos]! >> (7 - this.bit)) & 1);
      if (++this.bit === 8) {
        this.bit = 0;
        this.pos++;
      }
    }
    return value;
  }

  sb(n: number): number {
    const value = this.ub(n);
    return n > 0 && value >= 2 ** (n - 1) ? value - 2 ** n : value;
  }

  flag(): boolean { return this.ub(1) === 1; }

  rgb(): Rgba { return [this.u8(), this.u8(), this.u8(), 255]; }
  rgba(): Rgba { return [this.u8(), this.u8(), this.u8(), this.u8()]; }

  rect(): Rect {
    this.align();
    const n = this.ub(5);
    const rect = { xMin: this.sb(n), xMax: this.sb(n), yMin: this.sb(n), yMax: this.sb(n) };
    this.align();
    return rect;
  }

  matrix(): Matrix {
    this.align();
    let a = 1, b = 0, c = 0, d = 1;
    if (this.flag()) {
      const n = this.ub(5);
      a = this.sb(n) / 65536;
      d = this.sb(n) / 65536;
    }
    if (this.flag()) {
      const n = this.ub(5);
      b = this.sb(n) / 65536;
      c = this.sb(n) / 65536;
    }
    const n = this.ub(5);
    const tx = this.sb(n);
    const ty = this.sb(n);
    this.align();
    return [a, b, c, d, tx, ty];
  }

  /** CXFORMWITHALPHA; i moltiplicatori diventano frazioni di 1. */
  colorTransform(): ColorTransform {
    this.align();
    const hasAdd = this.flag();
    const hasMul = this.flag();
    const n = this.ub(4);
    const four = (): Rgba => [this.sb(n), this.sb(n), this.sb(n), this.sb(n)];
    const mul = hasMul ? (four().map((v) => v / 256) as Rgba) : ([1, 1, 1, 1] as Rgba);
    const add = hasAdd ? four() : ([0, 0, 0, 0] as Rgba);
    this.align();
    return { mul, add };
  }
}
