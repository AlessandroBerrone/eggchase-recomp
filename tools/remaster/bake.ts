/** Prepara le immagini dello stile in alta definizione, troppo lente da disegnare a ogni avvio. Uso: npm run bake */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = join(root, "src/render/remaster/hd");

const server = await createServer({ root, server: { host: "127.0.0.1", hmr: false }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env["CHROME_PATH"],
  channel: process.env["CHROME_PATH"] ? undefined : "chrome",
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto(`${server.resolvedUrls!.local[0]}tools/remaster/index.html`);
  await page.waitForFunction("window.bake");
  for (const name of ["background", "background-small", "body", "wingLeft", "wingRight"]) {
    const data = Buffer.from(((await page.evaluate(`bake("${name}")`)) as string).split(",")[1]!, "base64");
    writeFileSync(join(output, `${name}.webp`), data);
    console.log(`${name}.webp: ${Math.round(data.length / 1024)} kB`);
  }
} finally {
  await browser.close();
  await server.close();
}
