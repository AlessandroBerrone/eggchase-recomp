/** Confronta la grafica del porting con le schermate dell'originale. Uso: npm run compare [-- cartella] */
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Difference } from "./page.ts";

/** Pixel diversi ammessi nel riquadro peggiore, in percentuale. */
const LIMIT = 5.5;
const root = fileURLToPath(new URL("../../", import.meta.url));
const output = process.argv[2] ?? join(root, "build/compare");

const server = await createServer({ root, server: { host: "127.0.0.1", hmr: false }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env["CHROME_PATH"],
  channel: process.env["CHROME_PATH"] ? undefined : "chrome",
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto(`${server.resolvedUrls!.local[0]}tools/compare/index.html`);
  await page.waitForFunction("window.compare");
  mkdirSync(output, { recursive: true });
  for (const file of readdirSync(join(root, "test/reference")).filter((name) => name.endsWith(".jpg"))) {
    const [game, moment] = file.replace(".jpg", "").split("-");
    const result = (await page.evaluate(`compare("${game}", "${moment}")`)) as Difference;
    writeFileSync(join(output, `${game}-${moment}.png`), Buffer.from(result.image.split(",")[1]!, "base64"));
    const ok = result.worst <= LIMIT;
    if (!ok) process.exitCode = 1;
    console.log(`${ok ? "ok  " : "NO  "} ${game}-${moment}: al peggio ${result.worst.toFixed(1)}% di pixel diversi vicino a ${result.at}, differenza media ${result.mean.toFixed(2)}`);
  }
} finally {
  await browser.close();
  await server.close();
}
