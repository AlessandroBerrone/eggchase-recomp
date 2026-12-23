import { readSetting, writeSetting } from "../settings.ts";
import type { Library } from "./library.ts";
import { OriginalLook, type Look } from "./look.ts";
import { loadCartoon } from "./remaster/cartoon.ts";
import { loadHighDefinition } from "./remaster/hd.ts";
import { Remaster } from "./remaster/scene.ts";

/** Gli stili fra cui scegliere, nell'ordine in cui si alternano. */
export const LOOKS = ["hd", "cartoon", "original"] as const;
export type LookName = (typeof LOOKS)[number];

const KEY = "look";

export function savedLook(storage: Storage | undefined): LookName {
  const saved = readSetting(storage, KEY);
  return LOOKS.find((name) => name === saved) ?? "hd";
}

export function saveLook(name: LookName, storage: Storage | undefined): void {
  writeSetting(storage, KEY, name);
}

/** Carica ogni stile una volta sola, quando serve. */
export class LookLoader {
  private readonly loaded = new Map<LookName, Promise<Look>>();
  private readonly library: Library;

  constructor(library: Library) {
    this.library = library;
  }

  get(name: LookName): Promise<Look> {
    let look = this.loaded.get(name);
    if (!look) {
      look = this.load(name);
      this.loaded.set(name, look);
      // Dopo un errore di rete si può riprovare.
      look.catch(() => this.loaded.delete(name));
    }
    return look;
  }

  private async load(name: LookName): Promise<Look> {
    if (name === "original") return new OriginalLook(this.library);
    return new Remaster(await (name === "hd" ? loadHighDefinition() : loadCartoon()));
  }
}
