/**
 * Le osservazioni si salvano come differenze: ogni riga riporta solo i valori diversi da quelli attesi.
 * Un fotogramma (`*.frame`) ci si aspetta che avanzi, o resti fermo, come nel tick precedente;
 * gli altri valori ci si aspetta che non cambino.
 */
export type Value = string | number | null;
export type Values = Record<string, Value>;
export type Observation =
  | { tick: number; event: "move"; x: number }
  | { tick: number; event: "state" | "spawn" | "judge" | "end"; timer: number; values: Values };
export type Row = { tick: number; event: string; [key: string]: Value };

class Predictor {
  private values: Values = {};
  private readonly speed = new Map<string, number>();

  expected(key: string, newTick: boolean): Value {
    const value = this.values[key] ?? null;
    return newTick && typeof value === "number" && key.endsWith(".frame") ? value + (this.speed.get(key) ?? 1) : value;
  }

  observe(values: Values, newTick: boolean): void {
    for (const [key, value] of Object.entries(values)) {
      const before = this.values[key];
      if (newTick || value !== before) {
        const step = Number(value) - Number(before ?? NaN);
        this.speed.set(key, newTick && step === 0 ? 0 : 1);
      }
    }
    this.values = values;
  }

  keys(): string[] { return Object.keys(this.values); }
}

export function encode(observations: Observation[]): Row[] {
  const predictor = new Predictor();
  const rows: Row[] = [];
  for (const o of observations) {
    if (o.event === "move") {
      rows.push({ tick: o.tick, event: o.event, x: o.x });
      continue;
    }
    const newTick = o.event === "state";
    const changes = Object.entries(o.values).filter(([key, value]) => value !== predictor.expected(key, newTick));
    predictor.observe(o.values, newTick);
    // Uno stato senza novità si ricostruisce da solo; il primo porta anche l'orologio.
    if (rows.length === 0 || !newTick || changes.length > 0) {
      rows.push({ tick: o.tick, event: o.event, timer: o.timer, ...Object.fromEntries(changes) });
    }
  }
  return rows;
}

/** Ricostruisce tutte le osservazioni, comprese quelle degli stati omessi. */
export function decode(rows: Row[], msPerTick = 40): Observation[] {
  const predictor = new Predictor();
  const out: Observation[] = [];
  const first = rows.find((row) => row.event !== "move");
  if (!first) return out;
  const clock = Number(first["timer"]) - first.tick * msPerTick;
  const observe = (tick: number, event: "state" | "spawn" | "judge" | "end", changes: Values) => {
    const newTick = event === "state";
    const values: Values = {};
    for (const key of new Set([...predictor.keys(), ...Object.keys(changes)])) {
      values[key] = key in changes ? changes[key] ?? null : predictor.expected(key, newTick);
    }
    predictor.observe(values, newTick);
    out.push({ tick, event, timer: clock + tick * msPerTick, values });
  };
  let last = first.tick - 1;
  for (const { tick, event, timer: _, ...rest } of rows) {
    while (last < tick) {
      last++;
      if (last < tick || event !== "state") observe(last, "state", {});
    }
    if (event === "move") out.push({ tick, event, x: Number(rest["x"]) });
    else observe(tick, event as "state", rest);
  }
  return out;
}
