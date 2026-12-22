import { loadLibrary } from "../../src/render/library.ts";
import { Renderer } from "../../src/render/renderer.ts";
import { matchStage, titleStage, type Stage } from "../../src/render/stage.ts";
import { decode } from "../reference/encoding.ts";
import { replay } from "../reference/replay.ts";

const WIDTH = 800, HEIGHT = 600;
/**
 * Un pixel conta come diverso se nessuno dei nove intorno, nell'altra immagine, gli somiglia entro questa
 * soglia su 255. Così si ignorano la compressione JPEG e i bordi sfumati, non gli elementi spostati o mancanti.
 */
const TOLERANCE = 48;

/** Lato dei riquadri in cui si cerca il punto peggiore: un elemento sbagliato concentra lì i suoi pixel. */
const CELL = 20;

/** worst: percentuale di pixel diversi nel riquadro peggiore, che sta in `at`. */
export interface Difference { mean: number; worst: number; at: [number, number]; image: string }

/** Lo stage della partita al momento di una schermata: "start", "end" o un numero di tick. */
async function stageAt(game: string, moment: string): Promise<Stage> {
  if (moment === "start") return titleStage();
  const rows = await (await fetch(`/test/reference/${game}.json`)).json();
  let ended = false;
  for (const match of replay(decode(rows))) {
    // La schermata finale è stata ripresa un tick dopo la fine.
    if (moment === "end" ? ended : match.tick === Number(moment)) return matchStage(match);
    ended = match.phase === "over";
  }
  throw new Error("Momento non raggiunto");
}

function distance(a: Uint8ClampedArray, i: number, b: Uint8ClampedArray, j: number): number {
  return Math.max(Math.abs(a[i]! - b[j]!), Math.abs(a[i + 1]! - b[j + 1]!), Math.abs(a[i + 2]! - b[j + 2]!));
}

function hasMatch(a: Uint8ClampedArray, x: number, y: number, b: Uint8ClampedArray): boolean {
  const i = (y * WIDTH + x) * 4;
  for (let v = Math.max(0, y - 1); v <= Math.min(HEIGHT - 1, y + 1); v++) {
    for (let u = Math.max(0, x - 1); u <= Math.min(WIDTH - 1, x + 1); u++) {
      if (distance(a, i, b, (v * WIDTH + u) * 4) <= TOLERANCE) return true;
    }
  }
  return false;
}

function surface() {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}

const renderer = new Renderer(await loadLibrary("/"));

/** Disegna, confronta e restituisce anche un'immagine: porting, originale, differenze. */
async function compare(game: string, moment: string): Promise<Difference> {
  const ours = surface();
  renderer.draw(ours, await stageAt(game, moment));
  const original = surface();
  const image = new Image();
  image.src = `/test/reference/${game}-${moment}.jpg`;
  await image.decode();
  original.drawImage(image, 0, 0);

  const a = ours.getImageData(0, 0, WIDTH, HEIGHT).data;
  const b = original.getImageData(0, 0, WIDTH, HEIGHT).data;
  const marked = new ImageData(WIDTH, HEIGHT);
  let sum = 0;
  const cells = new Array<number>((WIDTH / CELL) * (HEIGHT / CELL)).fill(0);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const i = (y * WIDTH + x) * 4;
      const d = distance(a, i, b, i);
      const differs = d > TOLERANCE && !(hasMatch(a, x, y, b) && hasMatch(b, x, y, a));
      sum += d;
      if (differs) cells[Math.floor(y / CELL) * (WIDTH / CELL) + Math.floor(x / CELL)]!++;
      marked.data.set([Math.min(255, d * 3), differs ? 255 : 0, 0, 255], i);
    }
  }
  const sheet = document.createElement("canvas");
  sheet.width = WIDTH * 3;
  sheet.height = HEIGHT;
  const context = sheet.getContext("2d")!;
  context.drawImage(ours.canvas, 0, 0);
  context.drawImage(original.canvas, WIDTH, 0);
  context.putImageData(marked, WIDTH * 2, 0);
  const worst = Math.max(...cells);
  const cell = cells.indexOf(worst);
  const at: [number, number] = [(cell % (WIDTH / CELL)) * CELL, Math.floor(cell / (WIDTH / CELL)) * CELL];
  return { mean: sum / (WIDTH * HEIGHT), worst: (100 * worst) / CELL ** 2, at, image: sheet.toDataURL("image/png") };
}

Object.assign(window, { compare });
