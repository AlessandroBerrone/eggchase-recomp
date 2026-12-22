import type { Character, Movie } from "../extract/swf.ts";

/** Le risorse del gioco, caricate e pronte da disegnare. */
export interface Library {
  movie: Movie;
  bitmaps: Map<number, HTMLCanvasElement>;
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function pixels(image: HTMLImageElement, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return { canvas, context };
}

/** Unisce colore e alfa. Il colore dell'originale è premoltiplicato, quello di ImageData no. */
async function loadBitmap(base: string, bitmap: Extract<Character, { type: "bitmap" }>): Promise<HTMLCanvasElement> {
  const { width, height } = bitmap;
  const [image, mask] = await Promise.all([
    loadImage(base + bitmap.image),
    bitmap.alpha ? loadImage(base + bitmap.alpha) : undefined,
  ]);
  const { canvas, context } = pixels(image, width, height);
  if (!mask) return canvas;
  const color = context.getImageData(0, 0, width, height);
  const alpha = pixels(mask, width, height).context.getImageData(0, 0, width, height).data;
  for (let i = 0; i < alpha.length; i += 4) {
    const a = alpha[i]!;
    for (let c = i; c < i + 3; c++) color.data[c] = a === 0 ? 0 : (Math.min(color.data[c]!, a) * 255) / a;
    color.data[i + 3] = a;
  }
  context.putImageData(color, 0, 0);
  return canvas;
}

export async function loadLibrary(base = "./"): Promise<Library> {
  const response = await fetch(`${base}movie.json`);
  if (!response.ok) throw new Error(`movie.json: ${response.status}`);
  const movie = (await response.json()) as Movie;
  const bitmaps = new Map<number, HTMLCanvasElement>();
  await Promise.all(Object.entries(movie.characters).map(async ([id, character]) => {
    if (character.type === "bitmap") bitmaps.set(Number(id), await loadBitmap(base, character));
  }));
  return { movie, bitmaps };
}
