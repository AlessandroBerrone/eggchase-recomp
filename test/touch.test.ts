import assert from "node:assert/strict";
import { test } from "node:test";
import { Drag } from "../src/ui/touch.ts";

test("tocco: il cesto si sposta di quanto si sposta il dito, da dove ha toccato", () => {
  const drag = new Drag();
  drag.press(1, 700);
  assert.equal(drag.move(1, 690), -10);
  assert.equal(drag.move(1, 695), 5);
  drag.release(1);
  assert.equal(drag.move(1, 100), 0);
  // Un nuovo tocco altrove non fa saltare il cesto.
  drag.press(2, 50);
  assert.equal(drag.move(2, 53), 3);
});

test("tocco: con due dita comanda l'ultima, poi torna la prima senza salti", () => {
  const drag = new Drag();
  drag.press(1, 100);
  drag.press(2, 600);
  assert.equal(drag.move(1, 150), 0);
  assert.equal(drag.move(2, 610), 10);
  drag.release(2);
  assert.equal(drag.move(1, 155), 5);
});
