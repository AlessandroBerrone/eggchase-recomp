import { COMBO_STEP, MAX_MULTIPLIER } from "./endless.ts";
import type { Kind } from "./match.ts";

/** Ciò che serve di una partita finita. Livello e combo ci sono solo nella modalità senza fine. */
export interface Result { score: number; missed: number; caught: Readonly<Record<Kind, number>>; level?: number; bestCombo?: number }

/** I primati in una sola partita. */
export interface Best {
  score: number;
  normal: number;
  silver: number;
  gold: number;
  /** Uova prese in tutto. */
  eggs: number;
  /** Uova mancate: qui vince il numero più basso. */
  missed: number;
  /** Uova prese in una partita senza prendere escrementi. */
  clean: number;
  /** Livello raggiunto, solo senza fine. */
  level: number;
  /** Uova prese di fila, solo senza fine. */
  bestCombo: number;
}

/** Le somme di tutte le partite finite. */
export interface Totals { matches: number; eggs: number; gold: number }

export interface Records { best: Partial<Best>; totals: Totals }

/** Un obiettivo è raggiunto quando `value` arriva a `target`. Si ricava dai record: non c'è altro da salvare. */
export interface Goal { id: GoalId; target: number; value(records: Records): number }

export type GoalId = "first" | "score50" | "score100" | "score150" | "clean" | "perfect" | "gold5" | "matches10" | "eggs1000" | "gold50"
  | "level5" | "level10" | "score250" | "score750" | "combo40" | "clean60";

/** In una partita classica cadono 75 oggetti: in media 60 uova, che prese tutte valgono circa 140 punti. */
export const CLASSIC_GOALS: readonly Goal[] = [
  { id: "first", target: 1, value: ({ totals }) => totals.matches },
  { id: "matches10", target: 10, value: ({ totals }) => totals.matches },
  { id: "score50", target: 50, value: ({ best }) => best.score ?? 0 },
  { id: "eggs1000", target: 1000, value: ({ totals }) => totals.eggs },
  { id: "score100", target: 100, value: ({ best }) => best.score ?? 0 },
  { id: "gold50", target: 50, value: ({ totals }) => totals.gold },
  { id: "score150", target: 150, value: ({ best }) => best.score ?? 0 },
  { id: "gold5", target: 5, value: ({ best }) => best.gold ?? 0 },
  { id: "clean", target: 40, value: ({ best }) => best.clean ?? 0 },
  { id: "perfect", target: 1, value: ({ best }) => Number(best.missed === 0) },
];

/**
 * Tarati con giocatori simulati: uno medio arriva al livello 5 e a circa 150 punti, uno molto bravo
 * al 9 e a 800. Quelli in comune con la partita classica contano solo le partite senza fine.
 */
export const ENDLESS_GOALS: readonly Goal[] = [
  { id: "first", target: 1, value: ({ totals }) => totals.matches },
  { id: "matches10", target: 10, value: ({ totals }) => totals.matches },
  { id: "level5", target: 5, value: ({ best }) => best.level ?? 0 },
  { id: "eggs1000", target: 1000, value: ({ totals }) => totals.eggs },
  { id: "score250", target: 250, value: ({ best }) => best.score ?? 0 },
  { id: "gold50", target: 50, value: ({ totals }) => totals.gold },
  { id: "combo40", target: COMBO_STEP * (MAX_MULTIPLIER - 1), value: ({ best }) => best.bestCombo ?? 0 },
  { id: "clean60", target: 60, value: ({ best }) => best.clean ?? 0 },
  { id: "score750", target: 750, value: ({ best }) => best.score ?? 0 },
  { id: "level10", target: 10, value: ({ best }) => best.level ?? 0 },
];

export interface Outcome {
  /** I primati migliorati. La prima volta non contano: non c'era niente da battere. */
  improved: ReadonlySet<keyof Best>;
  /** Gli obiettivi raggiunti con questa partita. */
  reached: readonly GoalId[];
}

const BEST_KEYS = ["score", "normal", "silver", "gold", "eggs", "missed", "clean", "level", "bestCombo"] as const satisfies readonly (keyof Best)[];
const TOTAL_KEYS = ["matches", "eggs", "gold"] as const satisfies readonly (keyof Totals)[];

const beats = (key: keyof Best, value: number, old: number) => (key === "missed" ? value < old : value > old);
const isDone = (goal: Goal, records: Records) => goal.value(records) >= goal.target;

/** Record e obiettivi di una modalità di gioco: ogni modalità ha i suoi, salvati a parte. */
export class Progress {
  readonly goals: readonly Goal[];
  private saved: Records;
  private readonly storage: Pick<Storage, "getItem" | "setItem"> | undefined;
  private readonly key: string;

  /** Senza `storage`, come la classifica, tutto dura finché la pagina è aperta. */
  constructor(storage: Pick<Storage, "getItem" | "setItem"> | undefined, mode: string, goals: readonly Goal[]) {
    this.storage = storage;
    this.key = `eggchase.progress.${mode}`;
    this.goals = goals;
    this.saved = this.read({ best: {}, totals: { matches: 0, eggs: 0, gold: 0 } });
  }

  get records(): Records {
    return this.saved;
  }

  /** Tiene conto di un punteggio ottenuto prima che esistessero i record. */
  include(score: number | undefined): void {
    const { best, totals } = this.saved;
    if (score !== undefined && score > (best.score ?? -Infinity)) this.saved = { best: { ...best, score }, totals };
  }

  done(goal: Goal): boolean {
    return isDone(goal, this.saved);
  }

  /** Registra una partita arrivata alla fine. */
  record({ score, missed, caught, level, bestCombo }: Result): Outcome {
    const known = this.saved.best.score;
    // Un'altra scheda può aver salvato nel frattempo.
    if (this.storage) this.saved = this.read(this.saved);
    this.include(known);
    const before = this.saved;
    const { normal, silver, gold, dropping } = caught;
    const eggs = normal + silver + gold;
    const result = { score, normal, silver, gold, eggs, missed, clean: dropping === 0 ? eggs : 0, level, bestCombo };
    const best = { ...before.best };
    const improved = new Set<keyof Best>();
    for (const key of BEST_KEYS) {
      const value = result[key];
      const old = best[key];
      if (value === undefined || (old !== undefined && !beats(key, value, old))) continue;
      best[key] = value;
      if (old !== undefined) improved.add(key);
    }
    const { totals } = before;
    this.saved = { best, totals: { matches: totals.matches + 1, eggs: totals.eggs + eggs, gold: totals.gold + gold } };
    try {
      this.storage?.setItem(this.key, JSON.stringify(this.saved));
    } catch (error) {
      console.error("Record non salvati", error);
    }
    return { improved, reached: this.goals.filter((goal) => !isDone(goal, before) && this.done(goal)).map(({ id }) => id) };
  }

  private read(fallback: Records): Records {
    try {
      const saved = JSON.parse(this.storage?.getItem(this.key) ?? "null") as { best?: Record<string, unknown>; totals?: Record<string, unknown> } | null;
      if (typeof saved !== "object" || saved === null) return fallback;
      const best: Partial<Best> = {};
      for (const key of BEST_KEYS) {
        const value = saved.best?.[key];
        if (Number.isFinite(value)) best[key] = value as number;
      }
      const totals: Totals = { matches: 0, eggs: 0, gold: 0 };
      for (const key of TOTAL_KEYS) {
        const value = saved.totals?.[key];
        if (Number.isFinite(value)) totals[key] = value as number;
      }
      return { best, totals };
    } catch (error) {
      console.error("Record non leggibili", error);
      return fallback;
    }
  }
}
