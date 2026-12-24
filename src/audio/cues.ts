import type { Match } from "../game/match.ts";
import type { Outcome } from "../game/progress.ts";
import type { Effect } from "./effects.ts";

/** Ogni quanti tick cambia il numero prima della partita: 3, 2, 1 e via. */
const COUNT_TICKS = 25;
const COUNTS = 3;
/** Da qui il tempo sullo schermo diventa rosso. */
const LOW_TIME = 10;

/** Il suono del tempo che passa, da chiedere dopo ogni tick. `secondsBefore` è il tempo che restava prima. */
export function timeCue(match: Match, secondsBefore: number): Effect | undefined {
  if (match.phase === "countdown") {
    const step = (match.tick - 1) / COUNT_TICKS;
    if (!Number.isInteger(step)) return undefined;
    return step < COUNTS ? "count" : "go";
  }
  // Senza limite di tempo i secondi non cambiano mai.
  const { phase, secondsLeft } = match;
  return phase === "playing" && secondsLeft !== secondsBefore && secondsLeft > 0 && secondsLeft <= LOW_TIME ? "tick" : undefined;
}

/** Il motivo di fine partita: si festeggiano un nuovo record di punti e gli obiettivi raggiunti. */
export function endCue({ improved, reached }: Outcome): Effect {
  return improved.has("score") || reached.length > 0 ? "triumph" : "over";
}
