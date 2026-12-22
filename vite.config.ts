import { defineConfig } from "vite";

export default defineConfig({
  // Percorsi relativi: la stessa build gira in una sottocartella del web e dentro il programma Windows.
  base: "./",
  publicDir: "assets",
});
