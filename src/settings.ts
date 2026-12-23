/** Legge una scelta ricordata. Con i dati dei siti bloccati alcuni browser danno errore anche solo a leggerla. */
export function readSetting(storage: Storage | undefined, key: string): string | undefined {
  try {
    return storage?.getItem(`eggchase.${key}`) ?? undefined;
  } catch {
    return undefined;
  }
}

export function writeSetting(storage: Storage | undefined, key: string, value: string): void {
  try {
    storage?.setItem(`eggchase.${key}`, value);
  } catch (error) {
    console.error("Scelta non salvata", error);
  }
}
