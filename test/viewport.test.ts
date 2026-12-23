import assert from "node:assert/strict";
import { test } from "node:test";
import { fitStage, HEIGHT, visibleArea, WIDTH } from "../src/render/viewport.ts";

const SCREENS = {
  "4:3": [1024, 768], "5:4": [1280, 1024], "16:10": [1920, 1200], "16:9": [2560, 1440], "21:9": [3440, 1440],
  "32:9": [5120, 1440], "telefono": [844, 390], "telefono in verticale": [390, 844],
} as const;

for (const [name, [width, height]] of Object.entries(SCREENS)) {
  test(`schermo ${name}: il quadro dell'originale è intero e il paesaggio riempie il resto`, () => {
    const fit = fitStage(width, height);
    const area = visibleArea(width, height, fit);
    const [right, bottom] = [area.x + area.width, area.y + area.height];
    // Mezzo pixel di tolleranza, per l'arrotondamento ai pixel dello schermo.
    const slack = 0.5 / fit.scale + 1e-6;
    assert.ok(area.x <= slack && area.y <= slack && right >= WIDTH - slack && bottom >= HEIGHT - slack, JSON.stringify(area));
    assert.ok(Math.abs(area.width * fit.scale - width) < 1e-6 && Math.abs(area.height * fit.scale - height) < 1e-6);
    assert.ok(Math.abs(-area.x - (right - WIDTH)) <= 2 * slack, "non è al centro");
  });
}

test("schermo: a grandezza naturale non cambia nulla", () => {
  assert.deepEqual(fitStage(800, 600), { scale: 1, left: 0, top: 0 });
});
