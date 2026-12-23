import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/rubik/latin-600.css";
import { HenSounds } from "./audio.ts";
import { Highscores } from "./game/highscores.ts";
import { Match, TICK_MS } from "./game/match.ts";
import { loadLibrary } from "./render/library.ts";
import type { Look, Screen, View } from "./render/look.ts";
import { LookLoader, LOOKS, savedLook, saveLook, type LookName } from "./render/looks.ts";
import { Renderer } from "./render/renderer.ts";
import { BUTTONS, FIELDS, OVER_FRAME } from "./render/stage.ts";
import { applyLanguage, savedLanguage, type Language } from "./ui/language.ts";
import { ResultForm, ScoreTable } from "./ui/panels.ts";

const WIDTH = 800;
const HEIGHT = 600;
/** Dopo una pausa lunga, per esempio una scheda nascosta, il gioco riprende da dov'era. */
const MAX_LAG_MS = 250;

const STILL = window.matchMedia("(prefers-reduced-motion: reduce)");
const FILLS_SCREEN = window.matchMedia("(display-mode: fullscreen), (display-mode: standalone), (pointer: coarse)");

const canvas = document.querySelector("canvas")!;
const tools = document.querySelector<HTMLElement>("#tools")!;
const languageButton = document.querySelector<HTMLButtonElement>("#language")!;
const fullscreenButton = document.querySelector<HTMLButtonElement>("#fullscreen")!;
const context = canvas.getContext("2d")!;

const lookButtons = [...document.querySelectorAll<HTMLButtonElement>("#looks button")];

interface Setup { renderer: Renderer; looks: LookLoader; look: Look; lookName: LookName; storage: Storage | undefined; newSounds: () => HenSounds }

function start({ renderer, looks, look, lookName, storage, newSounds }: Setup): void {
  const highscores = new Highscores(storage);
  let language = savedLanguage(storage);
  let screen: Screen = "title";
  let showCursor = true;
  let match = new Match();
  let sounds: HenSounds | undefined;
  let pointed: View["pointed"];
  /** Posizione in classifica dell'ultima partita. */
  let latest: number | undefined;
  let mouseX = 0;
  let mouseY = 0;
  let last = performance.now();
  let lag = 0;
  let dirty = true;

  const view = (): View => ({
    screen, match, showCursor, language, pointed, mouseX, mouseY,
    time: STILL.matches ? 0 : performance.now(), progress: lag / TICK_MS,
  });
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
  const showLook = () => {
    document.documentElement.dataset["look"] = lookName;
    for (const button of lookButtons) button.ariaPressed = String(button.value === lookName);
    dirty = true;
  };
  const setLook = async (next: LookName) => {
    lookName = next;
    try {
      const loaded = await looks.get(next);
      // Nel frattempo si può averne scelto un altro.
      if (lookName !== next) return;
      look = loaded;
      pointed = undefined;
      saveLook(next, storage);
      showLook();
    } catch (error) {
      console.error("Stile non caricato", error);
      if (lookName === next) lookName = LOOKS.find((name) => name === document.documentElement.dataset["look"])!;
    }
  };
  const play = () => {
    match = new Match(undefined, performance.now());
    sounds ??= newSounds();
    lag = 0;
    show("match");
  };
  const render = () => {
    const { width, height } = canvas.getBoundingClientRect();
    const [pixelWidth, pixelHeight] = [Math.round(width * window.devicePixelRatio), Math.round(height * window.devicePixelRatio)];
    // Assegnare le dimensioni svuota il canvas e costa: solo quando cambiano.
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    look.draw(context, view());
  };
  const layout = () => {
    // Non window.innerWidth: sul telefono si allarga insieme al contenuto, e il gioco resterebbe tagliato.
    const { clientWidth, clientHeight } = document.documentElement;
    const fit = Math.min(clientWidth / WIDTH, clientHeight / HEIGHT);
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
    mouseY = ((event.clientY - box.top) * HEIGHT) / box.height;
    if (screen !== "title" && screen !== "credits") return;
    const button = event.target === canvas ? look.buttonAt(context, view(), mouseX, mouseY) : undefined;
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
  for (const button of lookButtons) button.addEventListener("click", () => void setLook(button.value as LookName));
  fullscreenButton.hidden = !document.fullscreenEnabled;
  fullscreenButton.addEventListener("click", toggleFullscreen);
  window.addEventListener("keydown", (event) => {
    const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
    if (typing || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === "f" && document.fullscreenEnabled) toggleFullscreen();
    // Funziona anche durante la partita, quando i pulsanti sono nascosti.
    if (key === "g") void setLook(LOOKS[(LOOKS.indexOf(lookName) + 1) % LOOKS.length]!);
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
    if (dirty || look.animated) {
      dirty = false;
      render();
    }
    requestAnimationFrame(loop);
  };
  setLanguage(language);
  showLook();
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
  const storage = openStorage();
  const looks = new LookLoader(library);
  const lookName = savedLook(storage);
  start({
    renderer: new Renderer(library), looks, look: await looks.get(lookName), lookName, storage,
    newSounds: () => new HenSounds(library.movie),
  });
} catch (error) {
  console.error(error);
  const message = document.createElement("p");
  message.textContent = "The game did not load. Reload the page to try again.";
  document.querySelector("#stage")!.replaceWith(message);
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch((error) => console.error("Gioco senza rete non disponibile", error));
}
