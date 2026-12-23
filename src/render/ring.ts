import type { Box } from "./renderer.ts";

/** Segna un pulsante disegnato come src/ui/style.css segna, con il gamepad, quelli della pagina. */
export function drawRing(g: CanvasRenderingContext2D, { x, y, width, height }: Box, radius: number): void {
  g.save();
  for (const [color, line] of [["rgb(0 0 0 / 0.6)", 9], ["#fff", 3]] as const) {
    g.beginPath();
    g.roundRect(x - 4, y - 4, width + 8, height + 8, radius);
    g.strokeStyle = color;
    g.lineWidth = line;
    g.stroke();
  }
  g.restore();
}
