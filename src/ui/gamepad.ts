/** Legge i gamepad, su computer e telefono. Il browser non avvisa quando si preme un tasto: vanno riletti a ogni fotogramma. */
export type Direction = "up" | "down" | "left" | "right";
export type PadButton = "accept" | "back" | "pause";

export interface PadInput {
  /** Se il giocatore sta toccando un gamepad. */
  active: boolean;
  /** Velocità del cesto, da -1 (tutta a sinistra) a 1. */
  move: number;
  /** Tasti premuti adesso, non quelli già tenuti premuti. */
  pressed: PadButton[];
  /** Un passo nei menu: si ripete finché la direzione resta premuta. */
  step: Direction | undefined;
}

/** La parte di `Gamepad` che serve. */
export interface PadState { index: number; axes: readonly number[]; buttons: readonly { pressed: boolean }[] }

/** Posizioni dei tasti nella disposizione "standard": A è ✕ sui controller PlayStation, B è ○. */
const BUTTONS: readonly [number, PadButton][] = [[0, "accept"], [1, "back"], [9, "pause"]];
const CROSS: readonly [number, Direction][] = [[12, "up"], [13, "down"], [14, "left"], [15, "right"]];
/** L1 e L2, R1 e R2: muovono il cesto come la croce, ma nei menu non fanno nulla. */
const LEFT_SHOULDERS = [4, 6];
const RIGHT_SHOULDERS = [5, 7];

/** Una levetta a riposo non sta mai esattamente a zero. */
const DEAD_ZONE = 0.2;
/** Nei menu la levetta vale come la croce solo se spinta con decisione, e smette tornando un po' indietro. */
const STICK_ON = 0.6;
const STICK_OFF = 0.4;
/** Croce e dorsali non hanno mezze misure: il cesto parte piano per gli aggiustamenti, poi accelera. */
const CROSS_START = 0.35;
const CROSS_RAMP_MS = 200;
const REPEAT_DELAY_MS = 400;
const REPEAT_MS = 120;

export class Gamepads {
  /** Tasti premuti all'ultima lettura, per ogni gamepad. */
  private held = new Map<number, Set<PadButton>>();
  private direction: Direction | undefined;
  private untilRepeat = 0;
  private crossSide = 0;
  private crossTime = 0;

  read(pads: readonly (PadState | null)[], elapsed: number): PadInput {
    const connected = pads.filter((pad) => pad !== null);
    const held = new Map<number, Set<PadButton>>();
    const pressed: PadButton[] = [];
    let stick = 0;
    let side = 0;
    let direction: Direction | undefined;
    for (const pad of connected) {
      const down = new Set(BUTTONS.filter(([index]) => pad.buttons[index]?.pressed).map(([, name]) => name));
      held.set(pad.index, down);
      // Il browser mostra un gamepad solo dopo la prima pressione: quella serve a svegliarlo, non a scegliere.
      const before = this.held.get(pad.index) ?? down;
      for (const name of down) if (!before.has(name) && !pressed.includes(name)) pressed.push(name);
      const [x = 0, y = 0] = pad.axes;
      if (Math.abs(x) > Math.abs(stick)) stick = x;
      const cross = CROSS.filter(([index]) => pad.buttons[index]?.pressed).map(([, name]) => name);
      const holds = (index: number) => pad.buttons[index]?.pressed;
      side ||= Number(cross.includes("right") || RIGHT_SHOULDERS.some(holds)) - Number(cross.includes("left") || LEFT_SHOULDERS.some(holds));
      direction ??= cross[0] ?? this.stickDirection(x, y);
    }
    this.held = held;
    const move = this.crossMove(side, elapsed) || stickMove(stick);
    const step = this.repeat(direction, elapsed);
    return { active: move !== 0 || direction !== undefined || [...held.values()].some((down) => down.size > 0), move, pressed, step };
  }

  /** Chi arriva a una nuova schermata tenendo una direzione premuta deve prima lasciarla. */
  settle(): void {
    this.untilRepeat = Infinity;
  }

  private stickDirection(x: number, y: number): Direction | undefined {
    const [size, name]: [number, Direction] = Math.abs(x) > Math.abs(y) ? [Math.abs(x), x < 0 ? "left" : "right"] : [Math.abs(y), y < 0 ? "up" : "down"];
    return size >= (name === this.direction ? STICK_OFF : STICK_ON) ? name : undefined;
  }

  private repeat(direction: Direction | undefined, elapsed: number): Direction | undefined {
    if (direction !== this.direction) {
      const settling = this.untilRepeat === Infinity && this.direction !== undefined && direction !== undefined;
      this.direction = direction;
      this.untilRepeat = settling ? Infinity : REPEAT_DELAY_MS;
      return settling ? undefined : direction;
    }
    if (!direction) return undefined;
    this.untilRepeat -= elapsed;
    if (this.untilRepeat > 0) return undefined;
    this.untilRepeat = REPEAT_MS;
    return direction;
  }

  private crossMove(side: number, elapsed: number): number {
    this.crossTime = side === this.crossSide ? this.crossTime + elapsed : 0;
    this.crossSide = side;
    return side * Math.min(1, CROSS_START + ((1 - CROSS_START) * this.crossTime) / CROSS_RAMP_MS);
  }
}

/** Vicino al centro la levetta è più dolce, per fermare il cesto nel punto giusto. */
function stickMove(x: number): number {
  const push = Math.min(1, Math.max(0, (Math.abs(x) - DEAD_ZONE) / (1 - DEAD_ZONE)));
  return push === 0 ? 0 : Math.sign(x) * push ** 1.5;
}
