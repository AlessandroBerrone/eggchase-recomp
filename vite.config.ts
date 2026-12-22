import { createHash } from "node:crypto";
import { cpSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { defineConfig, type Plugin } from "vite";

/** Rende il gioco installabile e giocabile senza rete. Agisce solo sulla build: in sviluppo niente cache. */
function installable(): Plugin {
  let out = "";
  return {
    name: "installable",
    apply: "build",
    configResolved(config) {
      out = join(config.root, config.build.outDir);
    },
    transformIndexHtml: () => [
      { tag: "link", attrs: { rel: "manifest", href: "./manifest.webmanifest" } },
      { tag: "link", attrs: { rel: "apple-touch-icon", href: "./icons/icon-180.png" } },
    ],
    closeBundle() {
      cpSync("src/pwa/icons", join(out, "icons"), { recursive: true });
      cpSync("src/pwa/manifest.webmanifest", join(out, "manifest.webmanifest"));
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== "sw.js")
        .map((entry) => join(entry.parentPath, entry.name).slice(out.length + 1).split(sep).join("/"))
        .sort();
      const worker = readFileSync("src/pwa/sw.js", "utf8");
      const hash = createHash("sha256").update(worker);
      for (const file of files) hash.update(file).update(readFileSync(join(out, file)));
      const list = files.map((file) => (file === "index.html" ? "./" : file));
      writeFileSync(join(out, "sw.js"), worker
        .replace('"__VERSION__"', JSON.stringify(hash.digest("hex").slice(0, 12)))
        .replace('JSON.parse("__FILES__")', JSON.stringify(list)));
    },
  };
}

export default defineConfig({
  // Percorsi relativi: la stessa build gira in qualsiasi sottocartella di un sito.
  base: "./",
  publicDir: "assets",
  plugins: [installable()],
});
