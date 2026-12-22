import { Match, type Luck } from "../../src/game/match.ts";
import type { Observation } from "./encoding.ts";

export type Observed = Extract<Observation, { values: unknown }>;
export const number = (o: Observed, key: string) => Number(o.values[key]);

export function wasCaught(o: Observed): boolean {
  const offset = number(o, "mousekorb_xpos") - number(o, "xpos");
  return offset >= -32 && offset <= 18;
}

/** Ogni valutazione della presa con lo stato che ha prodotto, cioè l'osservazione successiva. */
export function judgements(game: Observation[]) {
  const states = game.filter((o): o is Observed => o.event !== "move");
  return states.flatMap((o, i) => (o.event === "judge" ? [{ before: o, after: states[i + 1]!, kind: String(o.values["ei_sorte"]) }] : []));
}

/** Ripete le stesse scelte casuali fatte dall'originale. */
function luckOf(game: Observation[]): Luck {
  const spawns = game.filter((o): o is Observed => o.event === "spawn");
  const rolls = spawns.flatMap((o) => {
    const place = { 133: 0, 267: 200, 400: 334, 533: 467, 666: 600 }[number(o, "xpos")]!;
    const kind = { normal: 0, kacke: 60, silber: 80, gold: 95 }[String(o.values["ei_sorte"])]!;
    return [place, 0, kind];
  });
  const splats = judgements(game)
    .filter(({ before, kind }) => !wasCaught(before) && kind !== "kacke")
    .map(({ after }) => number(after, "eikaputt"));
  return { integer: () => rolls.shift()!, fraction: () => splats.shift()! };
}

/** Rigioca una partita registrata: a ogni next() avanza di un tick e restituisce la partita. */
export function* replay(game: Observation[]): Generator<Match, void> {
  const first = game.find((o): o is Observed => o.event === "state" && o.tick === 1)!;
  const moves = new Map(game.flatMap((o) => (o.event === "move" ? [[o.tick, o.x] as const] : [])));
  const match = new Match(luckOf(game), first.timer - 40);
  let mouse = 453; // il clic su START
  for (;;) {
    match.step(mouse);
    mouse = moves.get(match.tick) ?? mouse;
    yield match;
  }
}
