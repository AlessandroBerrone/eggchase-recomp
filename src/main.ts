import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/rubik/latin-600.css";
import { endCue, timeCue } from "./audio/cues.ts";
import { saveLevels, savedLevels, Sounds, type Levels } from "./audio/sounds.ts";
import { Highscores } from "./game/highscores.ts";
import { newMatch } from "./game/endless.ts";
import { TICK_MS, type Mode } from "./game/match.ts";
import { CLASSIC_GOALS, Progress, type Outcome } from "./game/progress.ts";
import { Updates } from "./pwa/updates.ts";
import { loadLibrary } from "./render/library.ts";
import { TOUCH } from "./render/device.ts";
import type { Look, Screen, View } from "./render/look.ts";
import { LookLoader, LOOKS, savedLook, saveLook, type LookName } from "./render/looks.ts";
import { Renderer } from "./render/renderer.ts";
import { BUTTONS, FIELDS, OVER_FRAME } from "./render/stage.ts";
import { BASKET_REACH, fitStage, HEIGHT, MAX_RATIO, visibleArea, WIDTH } from "./render/viewport.ts";
import { readSetting, writeSetting } from "./settings.ts";
import { Gamepads, type Direction, type PadButton } from "./ui/gamepad.ts";
import { EndlessHud } from "./ui/hud.ts";
import { applyLanguage, savedLanguage, type Language } from "./ui/language.ts";
import { applyViewSize, lockLandscape, toView, viewSize } from "./ui/landscape.ts";
import { MouseLock } from "./ui/mouselock.ts";
import { moveFocus } from "./ui/navigation.ts";
import { OptionsMenu } from "./ui/options.ts";
import { ResultForm, ResultsPanel } from "./ui/panels.ts";
import { PauseMenu, ResumeCount } from "./ui/pause.ts";
import { CONTROLS, Drag, type Control } from "./ui/touch.ts";

/** Dopo un blocco lungo del browser il gioco riprende da dov'era. */
const MAX_LAG_MS = 250;
/** Pixel dell'originale al secondo con la levetta a fondo: da una gallina all'altra più lontana in meno di una caduta. */
const PAD_SPEED = 1100;

const STILL = window.matchMedia("(prefers-reduced-motion: reduce)");
/** Solo in alcuni browser: a schermo intero lascia al gioco il tasto Esc, che altrimenti fa uscire. */
const keyboard = (navigator as Navigator & { keyboard?: { lock?(keys: string[]): Promise<void>; unlock?(): void } }).keyboard;

const stage = document.querySelector<HTMLElement>("#stage")!;
const canvas = document.querySelector("canvas")!;
const endlessButton = document.querySelector<HTMLButtonElement>("#title-endless")!;
const optionsButton = document.querySelector<HTMLButtonElement>("#title-options")!;
const fullscreenButton = document.querySelector<HTMLButtonElement>("#fullscreen")!;
const recordsButton = document.querySelector<HTMLButtonElement>("#records-button")!;
const pauseButton = document.querySelector<HTMLButtonElement>("#pause-button")!;
const context = canvas.getContext("2d", { alpha: false })!;

interface Setup { renderer: Renderer; looks: LookLoader; look: Look; lookName: LookName; storage: Storage | undefined; newSounds: (levels: Levels) => Sounds }

function start({ renderer, looks, look, lookName, storage, newSounds }: Setup): Updates {
  /** Classifica e record: ogni modalità ha i suoi. Gli obiettivi ci sono solo per la partita classica. */
  const boards = {
    classic: { scores: new Highscores(storage), progress: new Progress(storage, "classic", CLASSIC_GOALS) },
    endless: { scores: new Highscores(storage, "endless"), progress: new Progress(storage, "endless", []) },
  };
  const hud = new EndlessHud();
  // Chi giocava già ha punteggi in classifica, ma nessun record.
  for (const { scores, progress } of Object.values(boards)) progress.include(scores.list()[0]?.points);
  let language = savedLanguage(storage);
  let screen: Screen = "title";
  /** Nell'originale era vero: qui il puntatore in partita si mostra solo a chi lo chiede. */
  let showCursor = readSetting(storage, "cursor") === "shown";
  const savedControl = readSetting(storage, "control");
  /** Al primo avvio il dito non copre il cesto. */
  let control: Control = CONTROLS.find((name) => name === savedControl) ?? "relative";
  const drag = new Drag();
  const pads = new Gamepads();
  /** Se l'ultimo comando è arrivato da un gamepad. */
  let usingPad = false;
  /** Se l'ultimo puntatore usato è un mouse, e non un dito o una penna. */
  let usingMouse = false;
  let match = newMatch("classic");
  let sounds: Sounds | undefined;
  let levels = savedLevels(storage);
  let pointed: View["pointed"];
  /** Record e obiettivi dell'ultima partita finita. */
  let outcome: Outcome | undefined;
  let mouseX = 0;
  let mouseY = 0;
  /** Orologio delle animazioni di contorno: durante la pausa sta fermo. */
  let time = 0;
  let last = performance.now();
  let lag = 0;
  let dirty = true;
  /** Le misure della pagina, da `layout`: chiederle al browser a ogni fotogramma costa. */
  let page = viewSize();
  let stageWidth = page.width;

  const surface = () => {
    const fit = fitStage(canvas.width, canvas.height);
    return { fit, area: visibleArea(canvas.width, canvas.height, fit) };
  };
  const view = (): View => ({
    area: surface().area, screen, match, showCursor, language, pointed, usingPad, mouseX, mouseY,
    time: STILL.matches ? 0 : time, progress: lag / TICK_MS,
  });
  const showOptions = () => options.update({ look: lookName, language, control, ...levels, showCursor, fullscreen: document.fullscreenElement !== null });
  /** Durante la partita Esc deve aprire la pausa, non far uscire dallo schermo intero. */
  const guardEscape = () => {
    if (screen === "match" && document.fullscreenElement) {
      keyboard?.lock?.(["Escape"]).catch((error) => console.error("Tasto Esc non riservato", error));
    } else keyboard?.unlock?.();
  };
  /** Il puntatore scompare solo durante la partita, se non si è chiesto di vederlo. */
  const showPointer = () => {
    document.documentElement.style.cursor = canvas.style.cursor = screen === "match" && !showCursor ? "none" : "default";
  };
  /** Con il puntatore visibile il mouse resta libero: chi lo vede si accorge se esce dal gioco. */
  const mouseLock = new MouseLock(
    canvas,
    () => screen === "match" && !menu.open && usingMouse && !showCursor && !page.turned,
    (byUser) => {
      // Con il mouse bloccato i clic vanno tutti al gioco: il pulsante non si potrebbe premere.
      pauseButton.hidden = screen !== "match" || mouseLock.active;
      if (byUser) pause();
    },
  );
  const show = (next: Screen) => {
    screen = next;
    pointed = undefined;
    dirty = true;
    showPointer();
    // Nella schermata finale coprirebbe i contatori.
    fullscreenButton.hidden = !document.fullscreenEnabled || next === "match" || next === "form";
    endlessButton.hidden = optionsButton.hidden = recordsButton.hidden = next !== "title";
    pauseButton.hidden = next !== "match" || mouseLock.active;
    hud.update(next === "match" ? match : undefined);
    guardEscape();
    mouseLock.update();
    pads.settle();
    if (usingPad) select(titleOrCredits()?.initial);
  };
  const setLanguage = (next: Language) => {
    language = next;
    applyLanguage(language, storage);
    showOptions();
    dirty = true;
  };
  const setShowCursor = (next: boolean) => {
    showCursor = next;
    writeSetting(storage, "cursor", showCursor ? "shown" : "hidden");
    showPointer();
    showOptions();
    dirty = true;
  };
  const showLook = () => {
    document.documentElement.dataset["look"] = lookName;
    showOptions();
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
  /** Rigiocare e ricominciare restano nella modalità dell'ultima partita. */
  const play = (mode: Mode = match.mode) => {
    void lockLandscape();
    match = newMatch(mode, undefined, performance.now());
    lag = 0;
    // Il dito parte da dove vuole: il cesto lo aspetta al centro.
    if (usingPad || (TOUCH.matches && control === "relative")) mouseX = WIDTH / 2;
    count.stop();
    show("match");
    wakeSounds();
  };
  const count = new ResumeCount();
  const menu = new PauseMenu((choice) => {
    if (choice === "restart") play();
    else if (choice === "quit") {
      sounds?.silence();
      show("title");
      syncSounds();
    } else {
      count.start();
      mouseLock.update();
    }
  });
  /** In pausa tace tutto, ma con le opzioni aperte i volumi si devono sentire. */
  const syncSounds = () => {
    const paused = (menu.open || count.running) && !options.open;
    sounds?.setRunning(levels.sound && !paused && !document.hidden);
  };
  /** Il browser permette l'audio solo dopo un tocco o un tasto: prima non si crea niente. */
  const wakeSounds = () => {
    sounds ??= newSounds(levels);
    syncSounds();
  };
  const setLevels = (change: Partial<Levels>) => {
    levels = { ...levels, ...change };
    saveLevels(levels, storage);
    sounds?.setLevels(levels);
    syncSounds();
    showOptions();
  };
  const openOptions = () => {
    options.show();
    syncSounds();
  };
  const options = new OptionsMenu({
    look: (next) => void setLook(next),
    language: setLanguage,
    control: (next) => {
      control = next;
      writeSetting(storage, "control", control);
      showOptions();
    },
    sound: (sound) => setLevels({ sound }),
    music: (music) => setLevels({ music }),
    effects: (effects) => setLevels({ effects }),
    showCursor: setShowCursor,
    fullscreen: () => toggleFullscreen(),
  }, { closed: syncSounds, tryEffects: () => sounds?.play("normal") });
  const pause = () => {
    if (screen !== "match" || menu.open) return;
    count.stop();
    menu.show();
    mouseLock.update();
    syncSounds();
    pads.settle();
  };
  const render = () => {
    const ratio = window.devicePixelRatio;
    const [pixelWidth, pixelHeight] = [Math.round(stageWidth * ratio), Math.round(page.height * ratio)];
    // Assegnare le dimensioni svuota il canvas e costa: solo quando cambiano.
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    const { fit } = surface();
    context.setTransform(fit.scale, 0, 0, fit.scale, fit.left, fit.top);
    look.draw(context, view());
  };
  const layout = () => {
    page = viewSize();
    // Le posizioni delle dita valevano per le misure di prima.
    drag.clear();
    applyViewSize(page);
    stageWidth = Math.min(page.width, page.height * MAX_RATIO);
    const { scale, left, top } = fitStage(stageWidth, page.height);
    Object.assign(stage.style, { width: `${stageWidth}px`, height: `${page.height}px` });
    // Per i campi e la classifica, che la pagina mette sopra il disegno.
    for (const [name, value] of [["--scale", String(scale)], ["--left", `${left}px`], ["--top", `${top}px`]] as const) {
      stage.style.setProperty(name, value);
    }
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
      const { scores, progress } = boards[match.mode];
      const rank = name ? scores.add({ name, comment, points: match.score, date: new Date().toISOString() }) : undefined;
      show("highscores");
      results.show(match.mode, scores.list(), progress, language, outcome && { result: match, outcome, rank });
    },
  );
  /** Di quale modalità si guardano i record. */
  let browsed: Mode = "classic";
  const results = new ResultsPanel({
    again: () => play(),
    next: () => show("credits"),
    back: () => show("title"),
    otherMode: () => showRecords(browsed === "classic" ? "endless" : "classic"),
  });
  const showRecords = (mode: Mode) => {
    browsed = mode;
    const { scores, progress } = boards[mode];
    show("highscores");
    results.show(mode, scores.list(), progress, language);
  };

  const press = (button: number | undefined) => {
    switch (button) {
      case BUTTONS.start: play("classic"); break;
      case BUTTONS.hideCursor:
      case BUTTONS.showCursor:
        setShowCursor(button === BUTTONS.showCursor);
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
  const moveBasket = (distance: number) => {
    mouseX = Math.max(BASKET_REACH[0], Math.min(BASKET_REACH[1], mouseX + distance));
  };
  const point = (event: PointerEvent | MouseEvent, state: "over" | "down") => {
    const { x, y } = toView(event, page);
    const { scale, left, top } = fitStage(stageWidth, page.height);
    const touch = "pointerType" in event && event.pointerType === "touch";
    if (mouseLock.active && !touch) {
      // La posizione resta quella di quando il mouse è stato bloccato: valgono solo gli spostamenti.
      if (event.type !== "pointermove") return;
      moveBasket(event.movementX / scale);
      mouseY = Math.max(0, Math.min(HEIGHT, mouseY + event.movementY / scale));
      return;
    }
    const pointerX = (x - (page.width - stageWidth) / 2 - left) / scale;
    mouseY = (y - top) / scale;
    if (touch && event.type === "pointerdown") drag.press(event.pointerId, pointerX);
    const moved = touch ? drag.move(event.pointerId, pointerX) : 0;
    if (touch && control === "relative" && screen === "match") {
      // Nei menu il dito preme i pulsanti: il cesto resta dov'è.
      if (!menu.open) moveBasket(moved);
    } else mouseX = pointerX;
    if (screen !== "title" && screen !== "credits") return;
    const button = event.target === canvas ? look.buttonAt(context, view(), mouseX, mouseY) : undefined;
    if (button !== pointed?.button || state !== pointed?.state) dirty = true;
    pointed = button === undefined ? undefined : { button, state };
    canvas.style.cursor = button === undefined ? "default" : "pointer";
  };

  const toggleFullscreen = () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch((error) => {
      console.error("Schermo intero non disponibile", error);
      // La casella nelle opzioni torna com'era.
      showOptions();
    });
  };

  const setUsingPad = (next: boolean) => {
    if (usingPad === next) return;
    usingPad = next;
    dirty = true;
    document.documentElement.toggleAttribute("data-pad", next);
    form.usePad(next);
    if (next && !pointed && !options.open) select(titleOrCredits()?.initial);
  };
  /** Le schermate con pulsanti disegnati, che non possono avere il fuoco: qui i pulsanti si scorrono in ordine. */
  const titleOrCredits = (): { initial: number; items: (number | HTMLElement)[] } | undefined => {
    if (screen === "title") return { initial: BUTTONS.start, items: [BUTTONS.start, endlessButton, optionsButton, recordsButton, fullscreenButton].filter((item) => typeof item === "number" || !item.hidden) };
    if (screen === "credits") return { initial: BUTTONS.close, items: [BUTTONS.mail, BUTTONS.website, BUTTONS.close] };
    return undefined;
  };
  const select = (item: number | HTMLElement | undefined) => {
    if (item === undefined) return;
    if (typeof item === "number") {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      pointed = { button: item, state: "over" };
    } else {
      pointed = undefined;
      item.focus();
    }
    dirty = true;
  };
  const padStep = (direction: Direction) => {
    const drawn = titleOrCredits();
    if (options.open) moveFocus(document.querySelector<HTMLElement>("#options")!, direction, page);
    else if (menu.open) moveFocus(document.querySelector<HTMLElement>("#pause")!, direction, page);
    else if (screen === "form") form.step(direction);
    else if (screen === "highscores") moveFocus(document.body, direction, page);
    else if (drawn) {
      const { items, initial } = drawn;
      const current = items.findIndex((item) => (typeof item === "number" ? item === pointed?.button : item === document.activeElement));
      const next = current + (direction === "down" || direction === "right" ? 1 : -1);
      select(current < 0 ? initial : items[next]);
    }
  };
  const padPress = (button: PadButton) => {
    const focused = document.activeElement;
    if (options.open || menu.open) {
      if (button === "accept") {
        if (focused instanceof HTMLElement) focused.click();
      } else if (options.open) options.close();
      else menu.close();
    } else if (screen === "match") {
      if (button === "pause") pause();
    } else if (screen === "form") form.press(button);
    else if (screen === "title" && button === "pause") play("classic");
    else if (button === "back") results.goBack();
    else if (pointed) press(pointed.button);
    else if (focused instanceof HTMLButtonElement) focused.click();
    else select(titleOrCredits()?.initial);
  };
  const readPads = (elapsed: number) => {
    // Un'altra finestra in primo piano ha i suoi comandi.
    if (!document.hasFocus()) return;
    const input = pads.read(navigator.getGamepads?.() ?? [], elapsed);
    // Il primo passo mostra soltanto dov'è la scelta, senza spostarla.
    const waking = input.active && !usingPad;
    if (input.active) setUsingPad(true);
    for (const button of input.pressed) padPress(button);
    if (screen === "match" && !menu.open) {
      if (input.move) moveBasket((input.move * PAD_SPEED * match.pace * elapsed) / 1000);
    } else if (input.step && !(waking && pointed)) padStep(input.step);
  };

  window.addEventListener("pointermove", (event) => {
    setUsingPad(false);
    usingMouse = event.pointerType === "mouse";
    point(event, event.buttons & 1 ? "down" : "over");
  });
  window.addEventListener("pointerdown", (event) => {
    setUsingPad(false);
    usingMouse = event.pointerType === "mouse";
    point(event, "down");
    // Un dito libera il mouse; un clic lo blocca, se prima il browser non lo aveva permesso. Il pulsante di pausa fa già da sé.
    if (screen === "match" && event.target === canvas) mouseLock.update();
  });
  // Al tocco il permesso per l'audio arriva quando il dito si alza.
  for (const type of ["pointerup", "keydown"]) window.addEventListener(type, wakeSounds);
  window.addEventListener("pointerup", (event) => {
    point(event, "over");
    drag.release(event.pointerId);
  });
  window.addEventListener("pointercancel", (event) => drag.release(event.pointerId));
  canvas.addEventListener("click", (event) => {
    if (screen === "match") return;
    point(event, "over");
    press(pointed?.button);
  });
  endlessButton.addEventListener("click", () => play("endless"));
  optionsButton.addEventListener("click", openOptions);
  document.querySelector("#pause-options")!.addEventListener("click", openOptions);
  recordsButton.addEventListener("click", () => showRecords(match.mode));
  fullscreenButton.addEventListener("click", toggleFullscreen);
  pauseButton.addEventListener("click", pause);
  window.addEventListener("keydown", (event) => {
    const typing = event.target instanceof Element && event.target.matches("input:not([type=checkbox], [type=range]), textarea");
    if (typing || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === "f" && document.fullscreenEnabled) toggleFullscreen();
    if (options.open) {
      // Esc lo chiude il browser, come il tasto Indietro.
    } else if (key === "p" && menu.open) menu.close();
    else if (key === "p" || (key === "escape" && !menu.open && screen === "match")) {
      // Senza, lo stesso Esc chiuderebbe subito il menu appena aperto.
      event.preventDefault();
      pause();
    } else if (key === "escape") results.goBack();
    // Funzionano anche durante la partita, quando i pulsanti sono nascosti.
    if (key === "m") setLevels({ sound: !levels.sound });
    if (key === "g") void setLook(LOOKS[(LOOKS.indexOf(lookName) + 1) % LOOKS.length]!);
  });
  // Batteria scarica o cavo staccato: chi stava giocando così non può più muovere il cesto.
  window.addEventListener("gamepaddisconnected", () => {
    if (usingPad) pause();
  });
  window.addEventListener("resize", layout);
  document.addEventListener("fullscreenchange", () => {
    fullscreenButton.ariaPressed = String(document.fullscreenElement !== null);
    showOptions();
    guardEscape();
    // Dove Esc non si può riservare, il browser esce dallo schermo intero: in partita vale come pausa.
    if (!document.fullscreenElement) pause();
    layout();
  });
  // Chi passa ad altro non deve perdere la partita.
  window.addEventListener("blur", () => {
    // Al tocco basta l'evento qui sotto: passare a schermo intero può togliere il fuoco per un attimo.
    if (!TOUCH.matches) pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
    syncSounds();
  });

  /** Quando ricaricare la pagina non fa perdere niente: mai in partita, in pausa o mentre si scrive il nome. */
  const updates = new Updates(() => {
    if (document.hidden) return screen !== "match" && screen !== "form";
    return screen === "title" && !options.open;
  });

  const loop = (now: number) => {
    const elapsed = Math.max(0, now - last);
    last = now;
    readPads(Math.min(elapsed, MAX_LAG_MS));
    if (count.running) {
      count.advance(elapsed);
      if (!count.running) syncSounds();
    } else if (!menu.open) lag = Math.min(lag + elapsed, MAX_LAG_MS);
    if (!menu.open) time += elapsed;
    for (; lag >= TICK_MS; lag -= TICK_MS) {
      if (screen !== "match") continue;
      dirty = true;
      const { secondsLeft } = match;
      for (const event of match.step(mouseX)) {
        if (event.type === "cluck") void sounds?.cluck(event.sound);
        else if (event.type === "caught") sounds?.play(event.kind);
        else if (event.type === "missed") {
          // Lo sterco sull'erba non toglie punti: nessun suono, per non sembrare un errore.
          if (event.kind !== "dropping") sounds?.play("broken");
        } else sounds?.silence();
        if (event.type === "over") {
          // Subito, e non dopo il nome: chi chiude la pagina qui non perde i record.
          outcome = boards[match.mode].progress.record(match);
          sounds?.play(endCue(outcome));
          show("form");
          form.show();
        }
      }
      const cue = timeCue(match, secondsLeft);
      if (cue) sounds?.play(cue);
      if (screen === "match") hud.update(match);
    }
    if (dirty || (look.animates(screen) && !menu.open)) {
      dirty = false;
      render();
    }
    updates.apply();
    requestAnimationFrame(loop);
  };
  setLanguage(language);
  showLook();
  show("title");
  layout();
  requestAnimationFrame(loop);
  return updates;
}

/** Alcuni browser, con i dati dei siti bloccati, danno errore già alla lettura di `localStorage`. */
function openStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

let updates: Updates;
try {
  const library = await loadLibrary();
  const storage = openStorage();
  const looks = new LookLoader(library);
  const lookName = savedLook(storage);
  updates = start({
    renderer: new Renderer(library), looks, look: await looks.get(lookName), lookName, storage,
    newSounds: (levels) => new Sounds(library.movie, levels),
  });
} catch (error) {
  console.error(error);
  const message = document.createElement("p");
  message.textContent = "The game did not load. Reload the page to try again.";
  document.querySelector("#stage")!.replaceWith(message);
  // Una versione nuova può essere proprio quella che risolve il problema.
  updates = new Updates(() => true);
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  updates.watch("./sw.js").catch((error) => console.error("Gioco senza rete non disponibile", error));
}
