import { HenSounds } from "./audio.ts";
import { Highscores } from "./game/highscores.ts";
import { Match, TICK_MS } from "./game/match.ts";
import { loadLibrary } from "./render/library.ts";
import { Renderer } from "./render/renderer.ts";
import {
  BUTTONS, creditsStage, FIELDS, highscoreStage, matchStage, OVER_FRAME, titleStage, type Stage,
} from "./render/stage.ts";
import { applyLanguage, savedLanguage, type Language } from "./ui/language.ts";
import { ResultForm, ScoreTable } from "./ui/panels.ts";

const WIDTH = 800;
const HEIGHT = 600;
/** Dopo una pausa lunga, per esempio una scheda nascosta, il gioco riprende da dov'era. */
const MAX_LAG_MS = 250;

const FILLS_SCREEN = window.matchMedia("(display-mode: fullscreen), (display-mode: standalone), (pointer: coarse)");

const canvas = document.querySelector("canvas")!;
const tools = document.querySelector<HTMLElement>("#tools")!;
const languageButton = document.querySelector<HTMLButtonElement>("#language")!;
const fullscreenButton = document.querySelector<HTMLButtonElement>("#fullscreen")!;
const context = canvas.getContext("2d")!;

type Screen = "title" | "match" | "form" | "highscores" | "credits";

function start(renderer: Renderer, newSounds: () => HenSounds): void {
  const storage = openStorage();
  const highscores = new Highscores(storage);
  let language = savedLanguage(storage);
  let screen: Screen = "title";
  let showCursor = true;
  let match = new Match();
  let sounds: HenSounds | undefined;
  let pointed: Stage["pointed"];
  /** Posizione in classifica dell'ultima partita. */
  let latest: number | undefined;
  let mouseX = 0;
  let last = performance.now();
  let lag = 0;
  let dirty = true;

  const stage = (): Stage => ({ ...originalStage(), pointed, english: language === "en" });
  const originalStage = (): Stage => {
    switch (screen) {
      case "title": return titleStage(showCursor);
      case "highscores": return highscoreStage();
      case "credits": return creditsStage();
      default: return matchStage(match);
    }
  };
  const show = (next: Screen) => {
    screen = next;
    pointed = undefined;
    dirty = true;
    // Il puntatore scompare solo durante la partita, se chiesto nella schermata iniziale.
    document.documentElement.style.cursor = canvas.style.cursor = next === "match" && !showCursor ? "none" : "default";
    tools.hidden = next === "match";
  };
  const setLanguage = (next: Language) => {
    language = next;
    applyLanguage(language, storage);
    languageButton.textContent = language === "en" ? "DE" : "EN";
    languageButton.title = languageButton.ariaLabel = language === "en" ? "Original German texts" : "English texts";
    dirty = true;
  };
  const play = () => {
    match = new Match(undefined, performance.now());
    sounds ??= newSounds();
    lag = 0;
    show("match");
  };
  const render = () => {
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * window.devicePixelRatio);
    canvas.height = Math.round(height * window.devicePixelRatio);
    context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    renderer.draw(context, stage());
  };
  const layout = () => {
    const fit = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
    // In finestra il gioco resta a grandezza naturale; a schermo intero, installato o al tocco riempie lo schermo.
    const fill = document.fullscreenElement !== null || FILLS_SCREEN.matches;
    document.documentElement.style.setProperty("--scale", String(fill ? fit : Math.min(1, fit)));
    dirty = true;
  };

  const form = new ResultForm(
    {
      name: renderer.boxOf(FIELDS.name, OVER_FRAME),
      comment: renderer.boxOf(FIELDS.comment, OVER_FRAME),
      send: renderer.boxOf(BUTTONS.send, OVER_FRAME),
    },
    (name, comment) => {
      // Senza nome l'originale non registrava il punteggio.
      latest = name ? highscores.add({ name, comment, points: match.score, date: new Date().toISOString() }) : undefined;
      show("highscores");
      table.show(highscores.list(), latest, language);
    },
  );
  const table = new ScoreTable(play, () => show("credits"));

  const press = (button: number | undefined) => {
    switch (button) {
      case BUTTONS.start: play(); break;
      case BUTTONS.hideCursor:
      case BUTTONS.showCursor:
        showCursor = button === BUTTONS.showCursor;
        dirty = true;
        break;
      case BUTTONS.mail: window.location.href = "mailto:info@ldsign.de"; break;
      case BUTTONS.website: window.open("http://www.ldsign.de", "_blank", "noopener,noreferrer"); break;
      case BUTTONS.close:
        // Una scheda aperta dall'utente non si può chiudere: allora si riparte dall'inizio, come riavviando il gioco.
        window.close();
        show("title");
        break;
    }
  };
  const point = (event: MouseEvent, state: "over" | "down") => {
    const box = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - box.left) * WIDTH) / box.width;
    if (screen !== "title" && screen !== "credits") return;
    const y = ((event.clientY - box.top) * HEIGHT) / box.height;
    const button = event.target === canvas ? renderer.buttonAt(context, stage(), mouseX, y) : undefined;
    if (button !== pointed?.button || state !== pointed?.state) dirty = true;
    pointed = button === undefined ? undefined : { button, state };
    canvas.style.cursor = button === undefined ? "default" : "pointer";
  };

  const toggleFullscreen = () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch((error) => console.error("Schermo intero non disponibile", error));
  };

  window.addEventListener("pointermove", (event) => point(event, event.buttons & 1 ? "down" : "over"));
  window.addEventListener("pointerdown", (event) => point(event, "down"));
  window.addEventListener("pointerup", (event) => point(event, "over"));
  canvas.addEventListener("click", (event) => {
    point(event, "over");
    press(pointed?.button);
  });
  languageButton.addEventListener("click", () => {
    setLanguage(language === "en" ? "de" : "en");
    if (screen === "highscores") table.show(highscores.list(), latest, language);
  });
  fullscreenButton.hidden = !document.fullscreenEnabled;
  fullscreenButton.addEventListener("click", toggleFullscreen);
  window.addEventListener("keydown", (event) => {
    const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
    if (typing || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.key.toLowerCase() !== "f") return;
    if (document.fullscreenEnabled) toggleFullscreen();
  });
  window.addEventListener("resize", layout);
  document.addEventListener("fullscreenchange", () => {
    fullscreenButton.hidden = document.fullscreenElement !== null;
    layout();
  });

  const loop = (now: number) => {
    lag = Math.min(lag + now - last, MAX_LAG_MS);
    last = now;
    for (; lag >= TICK_MS; lag -= TICK_MS) {
      if (screen !== "match") continue;
      dirty = true;
      for (const event of match.step(mouseX)) {
        if (event.type === "cluck") void sounds?.play(event.sound);
        else sounds?.stop();
        if (event.type === "over") {
          show("form");
          form.show();
        }
      }
    }
    if (dirty) {
      dirty = false;
      render();
    }
    requestAnimationFrame(loop);
  };
  setLanguage(language);
  show("title");
  layout();
  requestAnimationFrame(loop);
}

/** Alcuni browser, con i dati dei siti bloccati, danno errore già alla lettura di `localStorage`. */
function openStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

try {
  const library = await loadLibrary();
  start(new Renderer(library), () => new HenSounds(library.movie));
} catch (error) {
  console.error(error);
  const message = document.createElement("p");
  message.textContent = "The game did not load. Reload the page to try again.";
  document.querySelector("#stage")!.replaceWith(message);
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch((error) => console.error("Gioco senza rete non disponibile", error));
}
