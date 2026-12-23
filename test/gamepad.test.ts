import assert from "node:assert/strict";
import { test } from "node:test";
import { Gamepads, type PadState } from "../src/ui/gamepad.ts";
import { spell } from "../src/ui/panels.ts";

const FRAME = 16;
const pad = (down: number[] = [], x = 0, y = 0): PadState[] => [
  { index: 0, axes: [x, y], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) },
];
/** Un gamepad già sveglio, con tutto a riposo. */
function awake(): Gamepads {
  const pads = new Gamepads();
  pads.read(pad(), FRAME);
  return pads;
}

test("gamepad: un tasto tenuto premuto vale una volta sola", () => {
  const pads = awake();
  assert.deepEqual(pads.read(pad([0]), FRAME).pressed, ["accept"]);
  assert.deepEqual(pads.read(pad([0]), FRAME).pressed, []);
  pads.read(pad(), FRAME);
  assert.deepEqual(pads.read(pad([0, 9]), FRAME).pressed, ["accept", "pause"]);
});

test("gamepad: la pressione che lo sveglia non sceglie nulla", () => {
  const input = new Gamepads().read(pad([0]), FRAME);
  assert.deepEqual(input.pressed, []);
  assert.equal(input.active, true);
});

test("gamepad: la levetta quasi ferma non muove il cesto e non conta come uso", () => {
  const input = awake().read(pad([], 0.15, -0.1), FRAME);
  assert.deepEqual([input.move, input.active], [0, false]);
});

test("gamepad: la levetta muove in proporzione, la croce accelera", () => {
  const pads = awake();
  assert.equal(pads.read(pad([], -1), FRAME).move, -1);
  const half = pads.read(pad([], 0.6), FRAME).move;
  assert.ok(half > 0 && half < 0.6);
  assert.ok(pads.read(pad([15]), FRAME).move < 0.5);
  assert.equal(pads.read(pad([15]), 300).move, 1);
});

test("gamepad: L1 e L2 muovono a sinistra, R1 e R2 a destra, ma non nei menu", () => {
  for (const [button, side] of [[4, -1], [6, -1], [5, 1], [7, 1]] as const) {
    const pads = awake();
    const input = pads.read(pad([button]), FRAME);
    assert.equal(Math.sign(input.move), side);
    assert.deepEqual([input.active, input.step, input.pressed], [true, undefined, []]);
    assert.equal(pads.read(pad([button]), 300).move, side);
  }
  assert.equal(awake().read(pad([4, 5]), FRAME).move, 0);
});

test("gamepad: nei menu la direzione si ripete, ma solo dopo un'attesa", () => {
  const pads = awake();
  assert.equal(pads.read(pad([13]), FRAME).step, "down");
  assert.equal(pads.read(pad([13]), 300).step, undefined);
  assert.equal(pads.read(pad([13]), 200).step, "down");
  assert.equal(pads.read(pad([], 0, -0.9), FRAME).step, "up");
});

test("gamepad: in una nuova schermata la direzione già premuta va prima lasciata", () => {
  const pads = awake();
  pads.read(pad([14]), FRAME);
  pads.settle();
  assert.equal(pads.read(pad([14]), 1000).step, undefined);
  pads.read(pad(), FRAME);
  assert.equal(pads.read(pad([14]), FRAME).step, "left");
});

test("nome con il gamepad: lettere in su e in giù, destra aggiunge, sinistra toglie", () => {
  assert.equal(spell("", "up"), "A");
  assert.equal(spell("A", "up"), "B");
  assert.equal(spell("A", "down"), " ");
  assert.equal(spell("AL", "right"), "ALA");
  assert.equal(spell("AL", "left"), "A");
  assert.equal(spell("Al", "up"), "AM");
});
