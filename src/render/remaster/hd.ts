import type { Kind } from "../../game/match.ts";
import { clamp, eggPath, ellipse, lerp, mix, rgb, seeded, shade, stepped, type Context, type Rect, type Rgb, type SpriteCache } from "./draw.ts";
import { pixelRatio, TOUCH } from "../device.ts";
import { HEIGHT } from "../viewport.ts";
import { BAR_Y, LAND_LEFT, LAND_RIGHT, type ButtonState, type HenPose, type Style } from "./scene.ts";

const FONT = "Rubik";
const DISPLAY = "Lilita One";
type Egg = Exclude<Kind, "dropping">;

/** Immagini preparate da `npm run bake`, con il riquadro che occupano. */
export const BAKED = {
  /** Riempie da solo uno schermo 21:9; i più larghi continuano allo specchio. */
  background: { x: -320, y: -120, width: 1440, height: 720 },
  body: { x: -48, y: 0, width: 96, height: 128 },
  wingLeft: { x: -20, y: -8, width: 40, height: 60 },
  wingRight: { x: -20, y: -8, width: 40, height: 60 },
} as const satisfies Record<string, Rect>;
/** Larghezza di un ciuffo d'erba e altezza delle sue radici. */
const TUFT = 25;
const ROOTS = 510;
type BakedName = keyof typeof BAKED;
/** Lo stesso sfondo per gli schermi alti fino a 1080 pixel: sul telefono quello per il 4K occuperebbe solo memoria. */
const SMALL_BACKGROUND = new URL("./hd/background-small.webp", import.meta.url).href;
const SMALL_HEIGHT = 1080;
const FILES: Readonly<Record<BakedName, string>> = {
  background: new URL("./hd/background.webp", import.meta.url).href,
  body: new URL("./hd/body.webp", import.meta.url).href,
  wingLeft: new URL("./hd/wingLeft.webp", import.meta.url).href,
  wingRight: new URL("./hd/wingRight.webp", import.meta.url).href,
};

const SHELL: Readonly<Record<Egg, readonly [string, string, string, string]>> = {
  normal: ["#ffffff", "#f3ede2", "#b9ab9a", "#efe3d2"],
  silver: ["#ffffff", "#b9c1ca", "#4d5660", "#c9d3dc"],
  gold: ["#fffbd0", "#ffc928", "#8f5203", "#ffdc6b"],
};

function egg(g: Context, x: number, y: number, s: number, kind: Egg): void {
  const [light, base, dark, rim] = SHELL[kind];
  eggPath(g, x, y, s);
  g.fillStyle = shade(g.createRadialGradient(x - s * 0.3, y - s * 0.4, s * 0.05, x - s * 0.05, y, s * 1.15), [0, light], [0.38, base], [0.86, dark], [1, rim]);
  g.fill();
  if (kind !== "normal") {
    // Il metallo riflette l'orizzonte.
    g.save();
    g.clip();
    const gold = kind === "gold";
    g.fillStyle = shade(g.createLinearGradient(0, y + s * 0.05, 0, y + s * 0.8),
      [0, "rgba(0,0,0,0)"], [0.14, gold ? "rgba(120,60,0,.4)" : "rgba(30,36,44,.36)"], [0.5, "rgba(0,0,0,0)"], [1, gold ? "rgba(255,240,150,.55)" : "rgba(235,245,255,.5)"]);
    ellipse(g, x, y + s * 0.75, s * 1.1, s * 0.72);
    g.fill();
    g.restore();
  }
  g.fillStyle = "rgba(255,255,255,.9)";
  ellipse(g, x - s * 0.3, y - s * 0.45, s * 0.11, s * 0.22, 0.5);
  g.fill();
}

function drop(g: Context, y: number, s: number): void {
  g.beginPath();
  g.moveTo(0, y - s);
  g.bezierCurveTo(s * 0.2, y - s * 0.35, s * 0.62, y, s * 0.55, y + s * 0.5);
  g.bezierCurveTo(s * 0.45, y + s * 1.05, -s * 0.45, y + s * 1.05, -s * 0.55, y + s * 0.5);
  g.bezierCurveTo(-s * 0.62, y, -s * 0.2, y - s * 0.35, 0, y - s);
  g.fillStyle = shade(g.createRadialGradient(-s * 0.2, y, s * 0.1, 0, y + s * 0.3, s), [0, "#ffffff"], [0.55, "#e6ead8"], [1, "#a9b08d"]);
  g.fill();
  g.fillStyle = "rgba(92,100,66,.55)";
  ellipse(g, s * 0.1, y + s * 0.52, s * 0.22, s * 0.28, 0.4);
  g.fill();
  g.fillStyle = "rgba(255,255,255,.9)";
  ellipse(g, -s * 0.24, y + s * 0.2, s * 0.08, s * 0.2, 0.3);
  g.fill();
}

function brokenEgg(g: Context, seed: number): void {
  g.save();
  g.scale(1, 0.55);
  for (const [spread, color] of [[1.12, "rgba(10,40,0,.28)"], [1.05, "rgba(10,40,0,.3)"], [1, ""]] as const) {
    g.beginPath();
    for (let a = 0; a < 6.28; a += 0.08) {
      const r = (27 + 6 * Math.sin(a * 3 + seed) + 4 * Math.sin(a * 5 + seed * 2)) * spread;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r + (color ? 5 : 0));
    }
    g.closePath();
    g.fillStyle = color || shade(g.createRadialGradient(-6, -8, 4, 0, 0, 36), [0, "#ffffff"], [0.75, "#f4f6f2"], [1, "#cbd6d2"]);
    g.fill();
  }
  g.restore();
  g.fillStyle = "rgba(150,110,20,.25)";
  ellipse(g, 1, 3, 13, 7.5);
  g.fill();
  g.fillStyle = shade(g.createRadialGradient(-5, -7, 1, 0, -1, 13), [0, "#fff3a8"], [0.35, "#ffc926"], [1, "#e07f05"]);
  ellipse(g, 0, -2, 12, 9);
  g.fill();
  g.fillStyle = "rgba(255,255,255,.85)";
  ellipse(g, -4, -6, 3.2, 1.8, -0.4);
  g.fill();
}

function droppingStain(g: Context): void {
  for (const [dy, color] of [[2.5, "rgba(10,40,0,.3)"], [0, "#e9eddc"]] as const) {
    g.fillStyle = color;
    g.beginPath();
    for (let a = 0; a < 6.28; a += 0.05) {
      const r = 13 + 6 * Math.max(0, Math.sin(a * 7)) + 3 * Math.sin(a * 3 + 1);
      g.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.5 + dy);
    }
    g.fill();
  }
  for (const [x, y, r] of [[-24, 4, 2.4], [23, -5, 2], [27, 5, 1.5]] as const) {
    ellipse(g, x, y, r * 1.3, r * 0.8);
    g.fill();
  }
  g.fillStyle = "rgba(100,110,72,.55)";
  ellipse(g, 1, 0, 6, 2.6, 0.1);
  g.fill();
  g.fillStyle = "rgba(255,255,255,.8)";
  ellipse(g, -6, -2, 4, 1.2, -0.2);
  g.fill();
}

const YELLOW: Rgb = [240, 200, 132];
function basketWeave(g: Context): void {
  const random = seeded(5);
  g.save();
  g.beginPath();
  g.moveTo(-33, -28);
  g.quadraticCurveTo(0, -13, 33, -28);
  g.lineTo(24, 24);
  g.quadraticCurveTo(0, 33, -24, 24);
  g.closePath();
  g.fillStyle = "#4e3213";
  g.fill();
  g.clip();
  const strand = (x: number, y: number, rx: number, ry: number, rotation: number, color: Rgb) => {
    g.save();
    g.translate(x, y);
    g.rotate(rotation);
    g.fillStyle = shade(g.createLinearGradient(0, -ry, 0, ry), [0, rgb(mix(color, [255, 240, 200], 0.38))], [0.5, rgb(color)], [1, rgb(mix(color, [50, 26, 6], 0.6))]);
    ellipse(g, 0, 0, rx, ry);
    g.fill();
    g.restore();
  };
  const [rows, columns] = [13, 15];
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1);
    const half = 33 - 9 * t;
    for (let i = 0; i < columns; i++) {
      const u = ((i + (j % 2 ? 0.5 : 0)) / columns) * 2 - 1;
      const angle = u * 1.5;
      const light = clamp(0.8 - u * 0.42 - Math.abs(u) ** 3 * 0.4 - t * 0.12 + (random() - 0.5) * 0.16);
      const width = Math.max(0.8, half * 0.13 * Math.cos(angle)) * 1.25;
      strand(Math.sin(angle) * half, -25 + 50 * t + Math.cos(angle) * 7.2, width, 2.5, 0, mix([92, 56, 20], YELLOW, light));
    }
  }
  g.restore();
  for (let i = 0; i <= 34; i++) {
    const angle = Math.PI * (i / 34);
    const color = mix([110, 66, 24], [250, 216, 150], clamp(0.95 - (i / 34) * 0.6));
    strand(-Math.cos(angle) * 34, -28 + Math.sin(angle) * 8.8, 4.2, 2.3, 0.75 - Math.cos(angle) * 0.5, color);
  }
}

/** Quanto sono abbassate le palpebre di ogni gallina, a riposo: è ciò che le distingue. */
const LIDS = [8.2, 6.6, 7.6, 8.8, 7];
const TILT = [0.06, -0.05, 0.1, 0, -0.09];

/** Il viso, dal fondo: occhi, iridi che seguono l'uovo, palpebre con il becco. Solo le iridi si spostano: il resto si conserva già disegnato. */
function face(g: Context, cache: SpriteCache, index: number, pose: HenPose): void {
  const [laying, blink] = [stepped(pose.laying), stepped(pose.blink, 8)];
  cache.draw(g, `eyes-${laying}`, { x: -20, y: 22, width: 40, height: 30 }, (context) => eyeballs(context, laying));
  for (const side of [-1, 1]) {
    const [x, y] = [side * 6.6 + pose.lookX * 2.6, 36.6 + lerp(pose.lookY * 2, -1.2, pose.laying)];
    g.save();
    g.translate(x, y);
    cache.draw(g, `iris-${laying}`, { x: -5, y: -5, width: 10, height: 10 }, (context) => iris(context, laying));
    g.restore();
  }
  cache.draw(g, `beak-${index}-${laying}-${blink}`, { x: -22, y: 22, width: 44, height: 52 }, (context) => lidsAndBeak(context, index, laying, blink));
}

const eyeRadius = (laying: number) => 7.4 + laying * 0.5;

function eyeballs(g: Context, laying: number): void {
  const [y, r] = [36, eyeRadius(laying)];
  for (const side of [-1, 1]) {
    const x = side * 7.3;
    g.fillStyle = "rgba(40,44,66,.45)";
    ellipse(g, x, y + 1, r + 1.6, r + 1.6);
    g.fill();
    g.fillStyle = shade(g.createRadialGradient(x - 2.4, y - 2.6, 1, x, y, r), [0, "#ffffff"], [0.7, "#f1eee2"], [1, "#b8b3a4"]);
    ellipse(g, x, y, r, r);
    g.fill();
  }
}

function iris(g: Context, laying: number): void {
  g.fillStyle = shade(g.createRadialGradient(0, 1, 1, 0, 0, 4), [0, "#ffcb45"], [1, "#a45505"]);
  ellipse(g, 0, 0, 3.9, 3.9);
  g.fill();
  g.fillStyle = "#0b0a0c";
  ellipse(g, 0, 0, 2.3 - laying * 0.8, 2.3 - laying * 0.8);
  g.fill();
  g.fillStyle = "#ffffff";
  ellipse(g, -1.5, -1.7, 1.05, 1.05);
  g.fill();
}

function lidsAndBeak(g: Context, index: number, laying: number, blink: number): void {
  for (const side of [-1, 1]) {
    const [x, y, r] = [side * 7.3, 36, eyeRadius(laying)];
    const lid = lerp(lerp(LIDS[index]!, 0, laying), 19, blink);
    if (lid > 1) {
      g.save();
      ellipse(g, x, y, r + 0.4, r + 0.4);
      g.clip();
      g.translate(x, y);
      g.rotate((side * 0.16 + TILT[index]!) * (1 - blink));
      g.fillStyle = shade(g.createLinearGradient(0, -8, 0, 6), [0, "#e8e8ec"], [0.6, "#a2a7b9"], [1, "#8d93a8"]);
      g.fillRect(-10, -10, 20, lid);
      g.fillStyle = "rgba(20,22,40,.6)";
      g.fillRect(-10, lid - 10, 20, 0.9);
      g.restore();
    }
  }
  g.fillStyle = "rgba(50,40,50,.35)";
  ellipse(g, 1, 54, 7, 4.4);
  g.fill();
  if (laying > 0.05) {
    g.fillStyle = "#6d1511";
    ellipse(g, 0, 49 + laying * 2, 4.6, 6 * laying);
    g.fill();
    g.fillStyle = "#e07a0a";
    g.beginPath();
    const jaw = 47 + laying * 6;
    g.moveTo(-4.6, jaw);
    g.quadraticCurveTo(0, jaw + 10, 4.6, jaw);
    g.quadraticCurveTo(0, jaw + 4, -4.6, jaw);
    g.fill();
  }
  const tip = 57 - laying * 5;
  g.fillStyle = shade(g.createLinearGradient(-7, 40, 7, 54), [0, "#ffe07a"], [0.45, "#ff9f14"], [1, "#a94d02"]);
  g.beginPath();
  g.moveTo(-6.6, 45);
  g.quadraticCurveTo(0, 37, 6.6, 45);
  g.quadraticCurveTo(4, 49, 0, tip);
  g.quadraticCurveTo(-4, 49, -6.6, 45);
  g.fill();
  g.fillStyle = "rgba(255,255,255,.65)";
  ellipse(g, -2, 43.4, 2.2, 1.1, -0.4);
  g.fill();
  for (const side of [-1, 1]) {
    const y = 59.5 + laying * 3;
    g.fillStyle = shade(g.createRadialGradient(side * 3 - 1, y - 2.5, 0, side * 3, y - 0.5, 5), [0, "#ff8a78"], [1, "#a01212"]);
    ellipse(g, side * 2.8, y, 2.5, 4.4, side * -0.2);
    g.fill();
  }
}

function legs(g: Context): void {
  g.lineCap = "round";
  for (const side of [-1, 1]) {
    const x = side * 9.3;
    g.strokeStyle = shade(g.createLinearGradient(x - 2, 0, x + 3, 0), [0, "#ffd35a"], [1, "#c57408"]);
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(x, 108);
    g.lineTo(x, 124);
    g.stroke();
    g.lineWidth = 3;
    for (const toe of [-5, 0, 5]) {
      g.beginPath();
      g.moveTo(x, 123.5);
      g.quadraticCurveTo(x + toe, 122.5, x + toe * 1.15, 128.5);
      g.stroke();
    }
  }
}

function write(g: Context, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "left"): void {
  g.font = `600 ${size}px ${FONT}`;
  g.textAlign = align;
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/** Lettere in rilievo: spessore scuro, colore sfumato e riflesso in alto. */
function embossed(g: Context, text: string, x: number, y: number, size: number, top: string, bottom: string): void {
  g.font = `${size}px "${DISPLAY}"`;
  g.textAlign = "center";
  g.lineJoin = "round";
  g.strokeStyle = "#10203f";
  g.fillStyle = "#10203f";
  g.lineWidth = size * 0.15;
  for (let i = 4; i >= 0; i--) g.strokeText(text, x + i * size * 0.012, y + i * size * 0.018);
  g.fillStyle = shade(g.createLinearGradient(0, y - size * 0.75, 0, y + size * 0.05), [0, top], [1, bottom]);
  g.fillText(text, x, y);
}

const FACE: Readonly<Record<ButtonState, readonly [string, string]>> = {
  up: ["#ffd45c", "#f08a12"], over: ["#ffe48c", "#ff9d26"], down: ["#e88a14", "#d87608"],
};

/** Il gioco del 2001 ridisegnato in alta definizione: stesso paesaggio, stesse galline pelose. */
export async function loadHighDefinition(): Promise<Style> {
  const height = Math.min(screen.width, screen.height) * pixelRatio();
  const files = TOUCH.matches && height <= SMALL_HEIGHT ? { ...FILES, background: SMALL_BACKGROUND } : FILES;
  const images = {} as Record<BakedName, HTMLImageElement>;
  await Promise.all([
    ...(Object.keys(FILES) as BakedName[]).map(async (name) => {
      const image = new Image();
      image.src = files[name];
      await image.decode();
      images[name] = image;
    }),
    document.fonts.load(`600 20px ${FONT}`), document.fonts.load(`20px "${DISPLAY}"`),
  ]);
  const baked = (g: Context, name: BakedName) => {
    const { x, y, width, height } = BAKED[name];
    g.drawImage(images[name], x, y, width, height);
  };
  const sprite = (g: Context, cache: SpriteCache, name: BakedName) => cache.draw(g, name, BAKED[name], (context) => baked(context, name));
  // Ciuffi davanti agli oggetti, mossi dal vento.
  const random = seeded(8);
  const blades = Array.from({ length: 588 }, () => ({ x: lerp(LAND_LEFT, LAND_RIGHT, random()), y: 507 + random() * 5, height: 9 + random() * 15, lean: (random() - 0.5) * 8 }));

  const tuft = (g: Context, i: number) => {
    g.lineWidth = 1.4;
    for (const { x, y, height, lean } of blades) {
      if (Math.floor(x / TUFT) !== i) continue;
      g.strokeStyle = shade(g.createLinearGradient(0, y, 0, y - height), [0, "#2c6a18"], [1, "#a9cf4a"]);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x, y - height * 0.6, x + lean, y - height);
      g.stroke();
    }
  };
  const landscape = (g: Context, area: Rect) => {
    const { x, y, width, height } = BAKED.background;
    const image = images.background;
    for (const edge of [x + 1, x + width - 1]) {
      if (edge < area.x || edge > area.x + area.width) continue;
      g.save();
      g.translate(edge * 2, 0);
      g.scale(-1, 1);
      baked(g, "background");
      g.restore();
    }
    baked(g, "background");
    // Negli schermi alti la prima e l'ultima riga si allungano: cielo sereno e, sotto la barra, erba.
    const bottom = y + height;
    if (area.y < y) g.drawImage(image, 0, 1, image.width, 1, x, area.y, width, y - area.y + 1);
    if (area.y + area.height > bottom) g.drawImage(image, 0, image.height - 2, image.width, 1, x, bottom - 1, width, area.y + area.height - bottom + 1);
  };

  return {
    layers: [{ still: "background", draw: (g, _, area) => landscape(g, area) }],
    ink: "#f4f8ff",
    font: (size) => `600 ${size}px ${FONT}`,
    wire(g, { x: left, width }) {
      g.fillStyle = shade(g.createLinearGradient(0, 125, 0, 130), [0, "#8d949c"], [0.35, "#3a3f46"], [1, "#14161a"]);
      g.fillRect(left, 125, width, 4.6);
      g.strokeStyle = "rgba(200,210,220,.35)";
      g.lineWidth = 0.7;
      g.beginPath();
      for (let x = Math.floor(left / 4) * 4; x < left + width; x += 4) {
        g.moveTo(x, 129);
        g.lineTo(x + 3, 125.5);
      }
      g.stroke();
    },
    hen(g, cache, index, pose) {
      const { laying } = pose;
      g.translate(-1, 126);
      g.scale(1 + laying * 0.07, 1 - laying * 0.07);
      g.translate(0, -126);
      cache.draw(g, "legs", { x: -20, y: 104, width: 40, height: 28 }, legs);
      sprite(g, cache, "body");
      for (const side of [-1, 1]) {
        g.save();
        g.translate(side * 26, 61);
        g.rotate(-side * lerp(0.36 + index * 0.02, 1.05, laying));
        sprite(g, cache, side < 0 ? "wingLeft" : "wingRight");
        g.restore();
      }
      face(g, cache, index, pose);
    },
    falling(g, cache, kind, speed, time) {
      const box = { x: -22, y: -26, width: 44, height: 52 };
      if (kind === "dropping") cache.draw(g, "falling-dropping", box, (context) => drop(context, 0, 20));
      else {
        g.rotate(Math.sin(speed * 7 + time / 5000) * 0.16);
        cache.draw(g, `falling-${kind}`, box, (context) => egg(context, 0, 0, 20, kind));
      }
    },
    stain(g, cache, name) {
      cache.draw(g, `stain-${name}`, { x: -44, y: -26, width: 88, height: 52 }, (context) => {
        if (name === "dropping") droppingStain(context);
        else brokenEgg(context, name === "egg1" ? 1.2 : 3.4);
      });
    },
    basketBack(g, cache, eggs) {
      cache.draw(g, `basket-back-${eggs}`, { x: -44, y: -56, width: 120, height: 100 }, (context) => {
        context.save();
        context.translate(22, 25);
        context.scale(1, 0.24);
        context.fillStyle = shade(context.createRadialGradient(0, 0, 18, 0, 0, 44), [0, "rgba(8,28,0,.5)"], [1, "rgba(8,28,0,0)"]);
        ellipse(context, 0, 0, 44, 44);
        context.fill();
        context.restore();
        context.fillStyle = shade(context.createLinearGradient(-33, 0, 33, 0), [0, "#2c1a0a"], [1, "#543616"]);
        ellipse(context, 0, -28, 33, 8.5);
        context.fill();
        const places = [[0, -29], [-14, -27], [14, -27], [2, -23]] as const;
        eggs.forEach((kind, i) => egg(context, places[i]![0], places[i]![1], 12.5, kind));
      });
    },
    basketFront: (g, cache) => cache.draw(g, "basket-front", { x: -42, y: -38, width: 84, height: 76 }, basketWeave),
    foreground(g, time, area, cache) {
      const last = Math.floor((area.x + area.width) / TUFT);
      for (let i = Math.floor(area.x / TUFT); i <= last; i++) {
        // Ogni ciuffo è già disegnato: il vento lo inclina, tenendo ferme le radici.
        const wind = Math.sin(time / 850 + ((i + 0.5) * TUFT) / 70) * 0.16;
        g.save();
        g.transform(1, 0, -wind, 1, wind * ROOTS, 0);
        cache.draw(g, `tuft-${i}`, { x: i * TUFT - 14, y: ROOTS - 28, width: TUFT + 28, height: 32 }, (context) => tuft(context, i));
        g.restore();
      }
    },
    popup(g, points) {
      const [top, bottom] = points < 0 ? ["#ff9d8c", "#d3271c"] : points === 1 ? ["#ffffff", "#dfe8f5"] : points === 5 ? ["#ffffff", "#9fb0c4"] : ["#fff3a0", "#ffb114"];
      embossed(g, points < 0 ? `−${-points}` : `+${points}`, 0, 12, points === 1 ? 30 : 38, top, bottom);
    },
    countdown: (g, text) => embossed(g, text, 0, 45, 130, "#ffffff", "#ffc93c"),
    bar(g, cache, { score, time, low, labels, caught }, area) {
      g.fillStyle = shade(g.createLinearGradient(0, BAR_Y, 0, HEIGHT), [0, "rgba(14,44,104,.86)"], [1, "rgba(6,20,58,.95)"]);
      g.fillRect(area.x, BAR_Y, area.width, area.y + area.height - BAR_Y);
      g.fillStyle = "rgba(170,210,255,.5)";
      g.fillRect(area.x, BAR_Y, area.width, 1);
      write(g, labels.score, 26, 549, 14, "#a9c6ee");
      write(g, score, 26, 577, 27, "#ffffff");
      write(g, labels.time, 122, 549, 14, "#a9c6ee");
      write(g, time, 122, 577, 27, low ? "#ff6b5e" : "#ffffff");
      caught.forEach(({ item, count }, i) => {
        const x = [336, 426, 512, 606, 722][i]!;
        g.save();
        g.translate(x, 556);
        cache.draw(g, `bar-${item}`, { x: -34, y: -22, width: 68, height: 44 }, (context) => {
          if (item === "missed") {
            context.scale(0.72, 0.72);
            brokenEgg(context, 1.2);
          } else if (item === "dropping") drop(context, 0, 14);
          else egg(context, 0, 0, 15, item);
        });
        g.restore();
        write(g, `× ${count}`, x + (item === "missed" ? 28 : 18), 563, 19, "#ffffff");
      });
    },
    logo(g, text) {
      // Come nella scritta del 2001: lettere inclinate a balzi, con due colori.
      const size = 118;
      g.font = `${size}px "${DISPLAY}"`;
      const widths = [...text].map((letter) => g.measureText(letter).width + 4);
      let x = -widths.reduce((sum, width) => sum + width, 0) / 2;
      g.transform(1, -0.07, -0.12, 1, 0, 0);
      [...text].forEach((letter, i) => {
        const yellow = text === "EGGchase" ? i < 3 : letter === "j" || i === 0;
        g.save();
        g.translate(x + widths[i]! / 2, 40 + (i % 2 ? -5 : 4));
        g.rotate(i % 2 ? 0.04 : -0.04);
        embossed(g, letter, 0, 0, size, yellow ? "#ffe96b" : "#ffffff", yellow ? "#ffa60a" : "#cfdcf0");
        g.restore();
        x += widths[i]!;
      });
    },
    heading: (g, text) => embossed(g, text, 0, 30, 92, "#ffffff", "#ffd45c"),
    panel(g, { x, y, width, height }) {
      g.beginPath();
      g.roundRect(x, y, width, height, 10);
      g.fillStyle = "rgba(8,22,56,.78)";
      g.fill();
      g.strokeStyle = "rgba(170,210,255,.35)";
      g.lineWidth = 1;
      g.stroke();
    },
    button(g, { x, y, width, height }, text, kind, state) {
      const [top, bottom] = FACE[state];
      g.beginPath();
      g.roundRect(x, y, width, height, 10);
      if (kind === "link") {
        g.fillStyle = state === "up" ? "rgba(150,195,255,.16)" : "rgba(150,195,255,.32)";
        g.fill();
        write(g, text, x + width / 2, y + height / 2 + 6, 17, "#ffd45c", "center");
        return;
      }
      g.fillStyle = shade(g.createLinearGradient(0, y, 0, y + height), [0, top], [1, bottom]);
      g.fill();
      write(g, text, x + width / 2 - 12, y + height / 2 + 10, 28, "#3a1d00", "center");
      g.beginPath();
      g.moveTo(x + width / 2 + 44, y + height / 2 - 11);
      g.lineTo(x + width / 2 + 63, y + height / 2);
      g.lineTo(x + width / 2 + 44, y + height / 2 + 11);
      g.fill();
    },
    checkbox(g, x, y, checked, over) {
      g.beginPath();
      g.roundRect(x - 9, y - 9, 18, 18, 4);
      g.fillStyle = over ? "#ffffff" : "#dfeaf8";
      g.fill();
      if (!checked) return;
      g.strokeStyle = "#d87608";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x - 5, y);
      g.lineTo(x - 1, y + 4.5);
      g.lineTo(x + 5.5, y - 5);
      g.stroke();
    },
    field(g, { x, y, width, height }) {
      g.beginPath();
      g.roundRect(x, y, width, height, 5);
      g.fillStyle = "#f6f9ff";
      g.fill();
    },
    send(g, x, y) {
      ellipse(g, x, y, 18, 18);
      g.fillStyle = shade(g.createLinearGradient(0, y - 18, 0, y + 18), [0, FACE.up[0]], [1, FACE.up[1]]);
      g.fill();
      g.fillStyle = "#3a1d00";
      g.beginPath();
      g.moveTo(x - 5, y - 9);
      g.lineTo(x + 10, y);
      g.lineTo(x - 5, y + 9);
      g.fill();
    },
  };
}
