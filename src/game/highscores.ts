/** Classifica locale. L'originale inviava questi stessi dati a un sito; qui restano sul computer. */
export interface Score { name: string; comment: string; points: number; date: string }

export const MAX_SCORES = 10;
const KEY = "eggchase.highscores";

function isScore(value: unknown): value is Score {
  if (typeof value !== "object" || value === null) return false;
  const { name, comment, points, date } = value as Record<string, unknown>;
  return typeof name === "string" && typeof comment === "string" && typeof date === "string" && Number.isFinite(points);
}

export class Highscores {
  private scores: Score[];
  private readonly storage: Pick<Storage, "getItem" | "setItem"> | undefined;

  /** Senza `storage`, per esempio se il browser lo blocca, la classifica dura finché la pagina è aperta. */
  constructor(storage: Pick<Storage, "getItem" | "setItem"> | undefined) {
    this.storage = storage;
    this.scores = this.read();
  }

  list(): readonly Score[] {
    return this.scores;
  }

  /** Aggiunge un punteggio e ne restituisce la posizione da 0, o undefined se resta fuori dalla classifica. */
  add(score: Score): number | undefined {
    // Un'altra scheda può aver salvato nel frattempo.
    if (this.storage) this.scores = this.read(this.scores);
    const after = this.scores.findIndex(({ points }) => points < score.points);
    const position = after === -1 ? this.scores.length : after;
    if (position >= MAX_SCORES) return undefined;
    this.scores = this.scores.toSpliced(position, 0, score).slice(0, MAX_SCORES);
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.scores));
    } catch (error) {
      console.error("Classifica non salvata", error);
    }
    return position;
  }

  private read(fallback: Score[] = []): Score[] {
    try {
      const saved: unknown = JSON.parse(this.storage?.getItem(KEY) ?? "null");
      if (!Array.isArray(saved)) return fallback;
      return saved.filter(isScore).sort((a, b) => b.points - a.points).slice(0, MAX_SCORES);
    } catch (error) {
      console.error("Classifica non leggibile", error);
      return fallback;
    }
  }
}
