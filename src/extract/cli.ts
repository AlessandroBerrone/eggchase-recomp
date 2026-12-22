import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ORIGINAL_SHA256, sha256, swfFromProjector } from "./projector.ts";
import { extractSwf } from "./swf.ts";

const input = process.argv[2];
const output = process.argv[3] ?? "assets";

try {
  if (!input) throw new Error("indica il percorso di EggHunt.exe: npm run extract -- <exe> [cartella]");
  const exe = readFileSync(input);
  if (sha256(exe) !== ORIGINAL_SHA256) throw new Error(`${input} non è la versione prevista (SHA-256 diverso)`);
  const { movie, files } = extractSwf(swfFromProjector(exe));
  files.set("movie.json", Buffer.from(JSON.stringify(movie, null, 1) + "\n"));
  for (const [name, data] of files) {
    const path = join(output, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  }
  const counts = new Map<string, number>();
  for (const { type } of Object.values(movie.characters)) counts.set(type, (counts.get(type) ?? 0) + 1);
  console.log(`${files.size} file in ${output}`);
  console.log([...counts].map(([type, n]) => `${type}: ${n}`).join(", ") + `, fotogrammi: ${movie.frames.length}`);
} catch (error) {
  console.error(`Estrazione fallita: ${(error as Error).message}`);
  process.exitCode = 1;
}
