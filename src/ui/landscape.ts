import { TOUCH } from "../render/device.ts";

/** Sotto questa altezza il menu di pausa si dispone in larghezza. */
const SHORT = 420;

/** `turned`: la pagina è ruotata di un quarto di giro, perché il telefono è in verticale. */
export interface ViewSize { width: number; height: number; turned: boolean }

/** Lo spazio del gioco. Su telefoni e tablet è sempre orizzontale. */
export function viewSize(): ViewSize {
  // Non window.innerWidth: sul telefono si allarga insieme al contenuto, e il gioco resterebbe tagliato.
  const { clientWidth, clientHeight } = document.documentElement;
  const turned = TOUCH.matches && clientHeight > clientWidth;
  return turned ? { width: clientHeight, height: clientWidth, turned } : { width: clientWidth, height: clientHeight, turned };
}

/** Ruota la pagina, se serve, e ne dà le misure al CSS. */
export function applyViewSize({ width, height, turned }: ViewSize): void {
  const root = document.documentElement;
  root.toggleAttribute("data-turned", turned);
  root.toggleAttribute("data-short", height <= SHORT);
  root.style.setProperty("--view-width", `${width}px`);
  root.style.setProperty("--view-height", `${height}px`);
}

/** Dal punto toccato sullo schermo a quello nella pagina, che può essere ruotata. */
export function toView({ clientX, clientY }: Pick<MouseEvent, "clientX" | "clientY">, { height, turned }: ViewSize): { x: number; y: number } {
  return turned ? { x: clientY, y: height - clientX } : { x: clientX, y: clientY };
}

/**
 * Mette in orizzontale lo schermo stesso. Va chiamata in risposta a un tocco: i browser lo permettono solo a schermo intero.
 * Dove non si può, come su iPhone, resta la rotazione della pagina.
 */
export async function lockLandscape(): Promise<void> {
  if (!TOUCH.matches) return;
  try {
    if (document.fullscreenEnabled && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await (screen.orientation as ScreenOrientation & { lock?(orientation: string): Promise<void> }).lock?.("landscape");
  } catch (error) {
    console.info("Orientamento non bloccato: resta la rotazione della pagina", error);
  }
}
