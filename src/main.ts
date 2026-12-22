import { HenSounds } from "./audio.ts";
import { Match, TICK_MS } from "./game/match.ts";
import { loadLibrary } from "./render/library.ts";
import { Renderer } from "./render/renderer.ts";
import { matchStage, titleStage } from "./render/stage.ts";

const WIDTH = 800;
const HEIGHT = 600;
const START_BUTTON = 25;
/** Dopo una pausa lunga, per esempio una scheda nascosta, il gioco riprende da dov'era. */
const MAX_LAG_MS = 250;

const canvas = document.querySelector("canvas")!;
const context = canvas.getContext("2d")!;

function start(renderer: Renderer, newSounds: () => HenSounds): void {
  let match: Match | undefined;
  let sounds: HenSounds | undefined;
  let mouseX = 0;
  let last = performance.now();
  let lag = 0;
  let dirty = true;

  const render = () => {
    const density = window.devicePixelRatio;
    canvas.width = Math.round(WIDTH * density);
    canvas.height = Math.round(HEIGHT * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    renderer.draw(context, match ? matchStage(match) : titleStage());
  };
  const point = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: ((event.clientX - box.left) * WIDTH) / box.width, y: ((event.clientY - box.top) * HEIGHT) / box.height };
  };
  const overStart = (event: PointerEvent) => {
    const { x, y } = point(event);
    return !match && renderer.buttonAt(context, titleStage(), x, y) === START_BUTTON;
  };

  window.addEventListener("pointermove", (event) => {
    mouseX = point(event).x;
    canvas.style.cursor = overStart(event) ? "pointer" : "default";
  });
  window.addEventListener("pointerdown", (event) => (mouseX = point(event).x));
  window.addEventListener("resize", () => (dirty = true));
  canvas.addEventListener("click", (event) => {
    if (!overStart(event as PointerEvent)) return;
    canvas.style.cursor = "default";
    match = new Match(undefined, performance.now());
    sounds = newSounds();
    lag = 0;
  });

  const loop = (now: number) => {
    lag = Math.min(lag + now - last, MAX_LAG_MS);
    last = now;
    for (; lag >= TICK_MS; lag -= TICK_MS) {
      if (!match) continue;
      dirty = true;
      for (const event of match.step(mouseX)) {
        if (event.type === "cluck") void sounds?.play(event.sound);
        else sounds?.stop();
      }
    }
    if (dirty) render();
    dirty = false;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

try {
  const library = await loadLibrary();
  start(new Renderer(library), () => new HenSounds(library.movie));
} catch (error) {
  console.error(error);
  const message = document.createElement("p");
  message.textContent = "Il gioco non si è caricato. Ricarica la pagina per riprovare.";
  canvas.replaceWith(message);
}
