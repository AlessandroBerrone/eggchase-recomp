/** Gioca l'originale in Ruffle e registra le partite di riferimento. Uso: vedi README.md in questa cartella. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { ORIGINAL_SHA256, sha256, swfFromProjector } from "../../src/extract/projector.ts";
import { encode, type Observation, type Value } from "./encoding.ts";
import { FIELDS, instrument } from "./instrument.ts";

/** Per ogni oggetto: [scarto del mouse dal suo x, ritardo in fotogrammi]. Si ripete in ciclo. */
const GAMES: { name: string; seed: number; plan: [number, number][]; shots: number[] }[] = [
  { name: "caught", seed: 1, plan: [[-7, 0]], shots: [10, 40, 70, 110, 135, 1500] },
  { name: "missed", seed: 2, plan: [[-150, 0], [150, 0]], shots: [135, 400] },
  { name: "edges", seed: 3, plan: [[-33, 0], [-32, 0], [18, 0], [19, 0]], shots: [] },
  { name: "late", seed: 4, plan: [[-7, 15], [-7, 16], [-7, 17], [-7, 18], [-7, 19]], shots: [] },
];
const MAX_TICKS = 3000;

const exePath = process.argv[2];
const output = process.argv[3] ?? "test/reference";
if (!exePath) throw new Error("Indica il percorso di EggHunt.exe: npm run reference -- <exe> [cartella]");
const exe = readFileSync(exePath);
if (sha256(exe) !== ORIGINAL_SHA256) throw new Error("EggHunt.exe non è la versione prevista");
const swf = instrument(swfFromProjector(exe));

const root = new URL("../../node_modules/@ruffle-rs/ruffle/", import.meta.url);
const server = createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://localhost").pathname;
  const send = (type: string, body: Buffer) => response.writeHead(200, { "content-type": type }).end(body);
  if (path === "/") return send("text/html", readFileSync(new URL("page.html", import.meta.url)));
  if (path === "/game.swf") return send("application/x-shockwave-flash", swf);
  const file = /^\/ruffle\/([\w.-]+\.(js|wasm))$/.exec(path);
  if (file) return send(file[2] === "js" ? "text/javascript" : "application/wasm", readFileSync(new URL(file[1]!, root)));
  response.writeHead(404).end();
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const browser = await chromium.launch({
  executablePath: process.env["CHROME_PATH"],
  channel: process.env["CHROME_PATH"] ? undefined : "chrome",
});

try {
  mkdirSync(output, { recursive: true });
  await Promise.all(GAMES.map(async ({ name, seed, plan, shots }) => {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    page.on("pageerror", (error) => console.error(`${name}: ${error.message}`));
    await page.goto(`${origin}/?seed=${seed}`);
    await page.evaluate("boot()");
    const run = (until: number, shot = false) => page.evaluate(`run(${JSON.stringify(plan)}, ${until}, ${shot})`);
    const shoot = (label: string) => page.screenshot({ path: join(output, `${name}-${label}.jpg`), type: "jpeg", quality: 92 });
    if (name === "caught") {
      await page.evaluate("draw()");
      await shoot("start");
    }
    await page.evaluate("start()");
    for (const tick of shots) {
      await run(tick, true);
      await shoot(String(tick).padStart(4, "0"));
    }
    if (!(await run(MAX_TICKS))) throw new Error(`${name}: la partita non finisce`);
    if (shots.length) {
      await page.evaluate("draw()");
      await shoot("end");
    }
    const log = (await page.evaluate("log")) as (string | number)[][];
    const parse = (v: string | number | undefined): Value => (v === undefined || v === "" ? null : Number.isNaN(Number(v)) ? v : Number(v));
    const events = encode(log.map(([tick, event, ...values]): Observation => event === "move"
      ? { tick: Number(tick), event, x: Number(values[0]) }
      : { tick: Number(tick), event: event as "state", timer: Number(values[0]), values: Object.fromEntries(FIELDS.map((key, i) => [key, parse(values[i + 1])])) }));
    const lines = events.map((event) => `  ${JSON.stringify(event)}`).join(",\n");
    writeFileSync(join(output, `${name}.json`), `[\n${lines}\n]\n`);
    console.log(`${name}: ${events.length} eventi`);
  }));
} finally {
  await browser.close();
  server.close();
}
