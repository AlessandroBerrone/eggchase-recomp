// Conserva tutto il gioco al primo avvio: poi parte subito e funziona senza rete.
// La build sostituisce i due valori qui sotto (vedi vite.config.ts). A ogni versione nuova i file si
// scaricano tutti insieme in una cache a parte: si gioca la vecchia per intero o la nuova per intero.
const VERSION = "__VERSION__";
const FILES = JSON.parse("__FILES__");
// Le pagine di uno stesso utente GitHub condividono le cache: si toccano solo quelle con questo prefisso.
const PREFIX = "eggchase-";
const CACHE = PREFIX + VERSION;

async function download() {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map((file) => new Request(file, { cache: "no-cache" })));
}

self.addEventListener("install", (event) => event.waitUntil(download()));

// La versione nuova aspetta il via della pagina (vedi updates.ts): attivarsi cancella i file della vecchia,
// che durante una partita servono ancora. Senza il via parte quando il gioco viene chiuso.
self.addEventListener("message", (event) => {
  if (event.data === "activate") event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => event.waitUntil((async () => {
  const old = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim();
})()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // ignoreVary: alcuni server rispondono "Vary: Origin" e script e stili non si ritroverebbero.
    const saved = await cache.match(request.mode === "navigate" ? "./" : request, { ignoreSearch: true, ignoreVary: true });
    if (saved) return saved;
    // Un altro gioco sullo stesso sito può aver svuotato la cache: si scarica di nuovo.
    const response = await fetch(request);
    event.waitUntil(cache.keys().then((keys) => (keys.length === 0 ? download() : undefined)).catch(() => {}));
    return response;
  })());
});
