import type { Kind } from "../../game/match.ts";
import { eggPath, ellipse, lerp, seeded, shade, stepped, type Context, type Rect, type SpriteCache } from "./draw.ts";
import { BAR_Y, LAND_BOTTOM, LAND_LEFT, LAND_RIGHT, WIRE_Y, type ButtonState, type HenPose, type Style } from "./scene.ts";

const FONT = "Lilita One";
const INK = "#1d1433";
type Egg = Exclude<Kind, "dropping">;
type Point = readonly [number, number];

/** Riempie e ripassa a inchiostro il tracciato corrente. */
function inked(g: Context, color: string, line = 3): void {
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = line;
  g.stroke();
}
function polygon(g: Context, ...points: readonly Point[]): void {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
}
function pen(g: Context): void {
  g.lineJoin = g.lineCap = "round";
}

function write(g: Context, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "left", line = 6): void {
  g.font = `${size}px "${FONT}"`;
  g.textAlign = align;
  g.lineJoin = "round";
  g.strokeStyle = INK;
  g.lineWidth = line;
  g.strokeText(text, x, y + 1.5);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

function sky(g: Context, { x, y, width, height }: Rect): void {
  g.fillStyle = "#19b5e6";
  g.fillRect(x, y, width, height);
  g.save();
  g.translate(640, 70);
  g.fillStyle = "rgba(255,255,255,.1)";
  for (let i = 0; i < 18; i++) {
    g.rotate(Math.PI / 9);
    polygon(g, [0, 0], [3000, -255], [3000, 255]);
    g.fill();
  }
  g.restore();
  g.fillStyle = shade(g.createLinearGradient(0, 60, 0, 430), [0, "rgba(180,245,240,0)"], [1, "rgba(214,252,226,.95)"]);
  g.fillRect(x, 0, width, 430);
}

const PUFFS = [[-62, 4, 30], [-28, -16, 38], [18, -24, 44], [58, -4, 34], [92, 10, 20]] as const;
function cloud(g: Context, x: number, y: number, size: number): void {
  const shape = (dy: number) => {
    g.beginPath();
    for (const [px, py, r] of PUFFS) {
      g.moveTo(px + r, py + dy);
      g.arc(px, py + dy, r, 0, Math.PI * 2);
    }
    g.roundRect(-92, -6 + dy, 204, 32, 16);
  };
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.beginPath();
  g.rect(-130, -90, 280, 116);
  g.clip();
  shape(0);
  g.fillStyle = "#a5e4f3";
  g.fill();
  g.clip();
  shape(-9);
  g.fillStyle = "#ffffff";
  g.fill();
  g.restore();
}
/** Posizione iniziale, altezza, grandezza e velocità in pixel al secondo. */
const CLOUDS = [[120, 215, 1, 5], [500, 205, 0.8, 4], [330, 290, 0.5, 2.5], [735, 175, 0.62, 3.2]] as const;
/** Ogni quanto si ripetono: il quadro dell'originale più il posto per entrare e uscire. */
const CLOUDS_EVERY = 1100;
function clouds(g: Context, time: number, area: Rect, cache: SpriteCache): void {
  const start = area.x - 150;
  const copies = Math.ceil((area.width + 300) / CLOUDS_EVERY);
  for (const [x, y, size, speed] of CLOUDS) {
    for (let i = 0; i < copies; i++) {
      const at = start + ((x - start + 3 * CLOUDS_EVERY + i * CLOUDS_EVERY + (time / 1000) * speed) % (copies * CLOUDS_EVERY));
      const box = { x: -96 * size, y: -74 * size, width: 212 * size, height: 104 * size };
      g.save();
      g.translate(at, y);
      cache.draw(g, `cloud-${size}`, box, (context) => cloud(context, 0, 0, size));
      g.restore();
    }
  }
}

function mountain(g: Context, left: number, x: number, y: number, right: number, light: string, dark: string): void {
  polygon(g, [left, 440], [x, y], [right, 440]);
  inked(g, light, 3.5);
  g.save();
  g.clip();
  g.fillStyle = dark;
  polygon(g, [x, y - 5], [x - 10, y + 46], [x + 16, y + 72], [x - 6, 440], [right + 10, 440]);
  g.fill();
  g.fillStyle = "#ffffff";
  polygon(g, [x, y - 8], [x - 60, y + 38], [x - 26, y + 32], [x - 12, y + 50], [x + 6, y + 30], [x + 24, y + 46], [x + 60, y + 36]);
  g.fill();
  g.fillStyle = "#bfd3f7";
  polygon(g, [x, y - 8], [x - 6, y + 20], [x + 6, y + 30], [x + 24, y + 46], [x + 60, y + 36]);
  g.fill();
  g.restore();
  polygon(g, [left, 440], [x, y], [right, 440]);
  g.stroke();
}

function pine(g: Context, x: number, base: number, height: number, width: number): void {
  g.beginPath();
  g.rect(x - width * 0.07, base - 16, width * 0.14, 24);
  inked(g, "#8a4a2b");
  for (let i = 0; i < 4; i++) {
    const y = base - 10 - (height - 20) * (i / 4) * 0.92;
    const h = height * 0.42 * (1 - i * 0.08);
    const w = (width * (1 - i * 0.2)) / 2;
    const tier = () => {
      g.beginPath();
      g.moveTo(x, y - h);
      g.quadraticCurveTo(x + w * 0.35, y - h * 0.35, x + w, y - 6);
      for (let j = 0; j < 5; j++) {
        const [from, to] = [x + w - (2 * w * j) / 5, x + w - (2 * w * (j + 1)) / 5];
        g.quadraticCurveTo((from + to) / 2, y + 11, to, j === 4 ? y - 6 : y);
      }
      g.quadraticCurveTo(x - w * 0.35, y - h * 0.35, x, y - h);
      g.closePath();
    };
    tier();
    g.fillStyle = "#0f8f6b";
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = "#0a6b5b";
    g.beginPath();
    g.moveTo(x + w * 0.12, y - h);
    g.quadraticCurveTo(x + w * 0.1, y - h * 0.3, x - w * 0.1, y + 14);
    g.lineTo(x + w + 9, y + 14);
    g.lineTo(x + w, y - h);
    g.fill();
    g.fillStyle = "#4cc987";
    g.beginPath();
    g.moveTo(x - 2, y - h + 4);
    g.quadraticCurveTo(x - w * 0.35, y - h * 0.3, x - w * 0.86, y - 8);
    g.quadraticCurveTo(x - w * 0.3, y - h * 0.25, x - 2, y - h + 4);
    g.fill();
    g.restore();
    tier();
    g.strokeStyle = INK;
    g.lineWidth = 3.5;
    g.stroke();
  }
}

const CROWN = [[600, 300, 42], [622, 240, 44], [676, 204, 48], [738, 226, 46], [776, 286, 44], [740, 334, 40], [684, 344, 42], [632, 336, 38], [690, 274, 60]] as const;
function oak(g: Context): void {
  g.beginPath();
  g.moveTo(662, 446);
  g.quadraticCurveTo(684, 400, 676, 330);
  g.lineTo(706, 330);
  g.quadraticCurveTo(702, 400, 728, 446);
  g.closePath();
  inked(g, "#b06a3b", 3.5);
  g.strokeStyle = "#7d4426";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(690, 380);
  g.quadraticCurveTo(692, 410, 700, 436);
  g.moveTo(682, 400);
  g.lineTo(680, 425);
  g.stroke();
  const crown = (dx: number, dy: number, grow: number) => {
    g.beginPath();
    for (const [x, y, r] of CROWN) {
      g.moveTo(x + dx + r + grow, y + dy);
      g.arc(x + dx, y + dy, r + grow, 0, Math.PI * 2);
    }
  };
  crown(0, 0, 3.5);
  g.fillStyle = INK;
  g.fill();
  crown(0, 0, 0);
  g.fillStyle = "#2c9c3e";
  g.fill();
  g.save();
  g.clip();
  crown(-9, -12, -3);
  g.fillStyle = "#5fd044";
  g.fill();
  g.fillStyle = "#a5ec58";
  for (const [x, y, r] of CROWN) {
    ellipse(g, x - r * 0.42, y - r * 0.5, r * 0.24, r * 0.13, -0.6);
    g.fill();
  }
  g.strokeStyle = "#1f7a35";
  for (const [x, y] of [[640, 270], [708, 250], [750, 290], [668, 318], [718, 318]] as const) {
    g.beginPath();
    g.arc(x, y, 13, 0.3, 2.2);
    g.stroke();
  }
  g.restore();
}

function meadow(g: Context): void {
  const row = (y: number, height: number, color: string, step: number, seed: number, line: number) => {
    const random = seeded(seed);
    g.beginPath();
    g.moveTo(LAND_LEFT, LAND_BOTTOM);
    g.lineTo(LAND_LEFT, y);
    for (let x = LAND_LEFT; x < LAND_RIGHT; x += step) {
      const tip = height * (0.5 + random() * 0.7);
      const lean = (random() - 0.5) * step * 0.9;
      g.quadraticCurveTo(x + step * 0.3, y - tip * 0.3, x + step / 2 + lean, y - tip);
      g.quadraticCurveTo(x + step * 0.65, y - tip * 0.3, x + step, y + (random() - 0.5) * 4);
    }
    g.lineTo(LAND_RIGHT + 40, LAND_BOTTOM);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    if (!line) return;
    g.strokeStyle = INK;
    g.lineWidth = line;
    g.stroke();
  };
  row(428, 20, "#2fae45", 15, 1, 3.2);
  row(446, 20, "#52c944", 19, 2, 0);
  row(470, 24, "#74dc43", 24, 3, 0);
  row(498, 26, "#98ea4b", 30, 4, 0);
  row(530, 26, "#7fdc46", 34, 5, 0);
  row(566, 28, "#98ea4b", 38, 6, 0);
  const random = seeded(12);
  for (let i = 0; i < 62; i++) {
    const [x, y] = [LAND_LEFT + ((i * 397) % (LAND_RIGHT - LAND_LEFT)) + random() * 20, 458 + random() * (i % 3 ? 42 : 130)];
    g.fillStyle = i % 2 ? "#ffffff" : "#ff8fc0";
    for (let k = 0; k < 5; k++) {
      ellipse(g, x + Math.cos(k * 1.257) * 4.2, y + Math.sin(k * 1.257) * 4.2, 3, 3);
      g.fill();
    }
    ellipse(g, x, y, 2.6, 2.6);
    g.fillStyle = "#ffd01f";
    g.fill();
  }
}

/** Gli abeti che si vedono solo sugli schermi larghi, dal più lontano. */
const SIDE_PINES = [
  [-62, 430, 110, 70], [-330, 428, 92, 60], [-470, 432, 120, 76], [878, 430, 104, 66], [1092, 430, 90, 58], [1300, 430, 112, 72],
  [-250, 438, 196, 116], [-600, 438, 210, 122], [1180, 438, 190, 112], [1420, 440, 250, 150],
  [-152, 442, 290, 172], [-400, 442, 260, 156], [982, 442, 300, 178],
] as const;

function land(g: Context): void {
  pen(g);
  mountain(g, -520, -400, 330, -270, "#8f86dd", "#6d61c4");
  mountain(g, -330, -196, 300, -60, "#a298ec", "#7a6fd2");
  mountain(g, 1010, 1110, 344, 1240, "#8f86dd", "#6d61c4");
  mountain(g, 850, 972, 312, 1100, "#a298ec", "#7a6fd2");
  mountain(g, 1230, 1360, 322, 1500, "#a298ec", "#7a6fd2");
  mountain(g, 500, 612, 338, 740, "#8f86dd", "#6d61c4");
  mountain(g, 300, 452, 306, 612, "#a298ec", "#7a6fd2");
  g.beginPath();
  g.moveTo(LAND_LEFT, 600);
  for (let x = LAND_LEFT; x <= LAND_RIGHT; x += 10) g.lineTo(x, 404 + Math.sin(x * 0.012 + 1) * 16);
  g.lineTo(LAND_RIGHT, 600);
  inked(g, "#4fc36a", 3.5);
  for (const [x, base, height, width] of SIDE_PINES) pine(g, x, base, height, width);
  pine(g, 330, 428, 96, 62);
  pine(g, 46, 436, 205, 118);
  pine(g, 190, 442, 330, 196);
  oak(g);
  meadow(g);
}

const SHELL: Readonly<Record<Egg, readonly [string, string, string]>> = {
  normal: ["#fff6e4", "#e9c9a4", "#ffffff"], silver: ["#c9d6ea", "#8291b8", "#ffffff"], gold: ["#ffc91f", "#f08a0c", "#fff7b8"],
};
function egg(g: Context, x: number, y: number, s: number, kind: Egg, rotation = 0, line = 3): void {
  const [light, dark, shine] = SHELL[kind];
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  eggPath(g, 0, 0, s);
  g.fillStyle = dark;
  g.fill();
  g.save();
  g.clip();
  eggPath(g, -s * 0.16, -s * 0.14, s * 0.97);
  g.fillStyle = light;
  g.fill();
  g.restore();
  eggPath(g, 0, 0, s);
  g.strokeStyle = INK;
  g.lineWidth = line;
  g.stroke();
  g.fillStyle = shine;
  ellipse(g, -s * 0.32, -s * 0.36, s * 0.13, s * 0.25, 0.45);
  g.fill();
  ellipse(g, -s * 0.42, s * 0.06, s * 0.07, s * 0.09);
  g.fill();
  g.restore();
}

function brokenEgg(g: Context, flip = 1): void {
  ellipse(g, 2, 8, 42, 9);
  g.fillStyle = "rgba(20,90,30,.35)";
  g.fill();
  g.save();
  g.scale(flip, 1);
  g.beginPath();
  g.moveTo(-36, 2);
  g.bezierCurveTo(-42, -14, -20, -10, -14, -15);
  g.bezierCurveTo(-4, -22, 8, -12, 18, -14);
  g.bezierCurveTo(34, -17, 42, -4, 34, 3);
  g.bezierCurveTo(30, 10, 16, 6, 8, 11);
  g.bezierCurveTo(-2, 17, -12, 8, -20, 10);
  g.bezierCurveTo(-28, 12, -34, 10, -36, 2);
  g.closePath();
  inked(g, "#ffffff");
  g.restore();
  ellipse(g, -2 * flip, -4, 13, 8.5);
  inked(g, "#ffc21c", 2.6);
  ellipse(g, -2 * flip - 4, -7, 4, 2, -0.3);
  g.fillStyle = "#fff3b0";
  g.fill();
}

function drop(g: Context, s: number, line: number): void {
  g.beginPath();
  g.moveTo(0, -s);
  g.bezierCurveTo(s * 0.2, -s * 0.3, s * 0.66, -s * 0.05, s * 0.6, s * 0.42);
  g.bezierCurveTo(s * 0.5, s, -s * 0.5, s, -s * 0.6, s * 0.42);
  g.bezierCurveTo(-s * 0.66, -s * 0.05, -s * 0.2, -s * 0.3, 0, -s);
  g.closePath();
  inked(g, "#e3ebcd", line);
  g.fillStyle = "#7d8a62";
  ellipse(g, s * 0.1, s * 0.42, s * 0.22, s * 0.25);
  g.fill();
  g.fillStyle = "#ffffff";
  ellipse(g, -s * 0.3, s * 0.12, s * 0.09, s * 0.18, 0.3);
  g.fill();
}

function droppingStain(g: Context): void {
  g.beginPath();
  for (let a = 0; a < 6.28; a += 0.05) {
    const r = 15 + 7 * Math.max(0, Math.sin(a * 7)) + 2 * Math.sin(a * 3 + 1);
    g.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.55);
  }
  g.closePath();
  inked(g, "#e3ebcd", 2.8);
  g.fillStyle = "#7d8a62";
  ellipse(g, 1, 0, 7, 3.4);
  g.fill();
  g.fillStyle = "#ffffff";
  ellipse(g, -8, -3, 4, 1.6, -0.2);
  g.fill();
}

/** Ogni gallina ha un carattere: piume, cresta, occhi, palpebre e sopracciglia. */
interface Character { light: string; dark: string; comb: readonly Point[]; eyes: Point; lid?: number; angry?: boolean; wing: number }
const HENS: readonly Character[] = [
  { light: "#ffffff", dark: "#cbd6f2", comb: [[-12, 28], [-20, 10], [-8, 12], [-3, -1], [4, 10], [15, 4], [13, 28]], eyes: [12, 12], angry: true, wing: 0.05 },
  { light: "#ffd9a0", dark: "#ef9f5c", comb: [[-10, 28], [-12, 8], [-2, 4], [2, 4], [10, 4], [14, 13], [11, 28]], eyes: [13, 10], lid: 17, wing: -0.1 },
  { light: "#ffffff", dark: "#cbd6f2", comb: [[-12, 28], [-20, 12], [-8, 14], [-3, 1], [4, 12], [15, 6], [13, 28]], eyes: [13, 13], wing: 0 },
  { light: "#c98358", dark: "#97533c", comb: [[-8, 28], [-6, 4], [2, 14], [6, 2], [9, 14], [18, 9], [12, 28]], eyes: [10, 14], wing: 0.12 },
  { light: "#fff3dc", dark: "#e8c79f", comb: [[-12, 28], [-22, 14], [-10, 14], [-12, 3], [1, 12], [10, 6], [13, 28]], eyes: [12, 12], lid: 14, wing: -0.05 },
];

function henBody(g: Context, { light, dark, comb }: Character): void {
  pen(g);
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(side * 11, 108);
    g.lineTo(side * 11, 125);
    g.strokeStyle = INK;
    g.lineWidth = 7.5;
    g.stroke();
    g.strokeStyle = "#ff9d1c";
    g.lineWidth = 3.4;
    g.stroke();
    ellipse(g, side * 11.5, 126.5, 9, 4);
    inked(g, "#ff9d1c", 2.6);
  }
  g.beginPath();
  g.moveTo(...comb[0]!);
  for (let i = 1; i < comb.length - 1; i++) {
    const [[x, y], [nextX, nextY]] = [comb[i]!, comb[i + 1]!];
    g.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
  }
  g.lineTo(...comb.at(-1)!);
  g.closePath();
  inked(g, "#ff3d52");
  const body = () => {
    g.beginPath();
    g.moveTo(0, 17);
    g.bezierCurveTo(24, 17, 25, 38, 27, 54);
    g.bezierCurveTo(30, 68, 41, 76, 39, 92);
    g.bezierCurveTo(37, 110, 20, 116, 0, 116);
    g.bezierCurveTo(-20, 116, -37, 110, -39, 92);
    g.bezierCurveTo(-41, 76, -30, 68, -27, 54);
    g.bezierCurveTo(-25, 38, -24, 17, 0, 17);
    g.closePath();
  };
  body();
  g.fillStyle = dark;
  g.fill();
  g.save();
  g.clip();
  g.translate(-7, -6);
  body();
  g.fillStyle = light;
  g.fill();
  g.restore();
  g.strokeStyle = dark;
  g.lineWidth = 2.6;
  for (const [x, y] of [[-12, 84], [3, 80], [-5, 95], [12, 93]] as const) {
    g.beginPath();
    g.arc(x, y, 5, 0.25, 2.9);
    g.stroke();
  }
  body();
  g.strokeStyle = INK;
  g.lineWidth = 3.6;
  g.stroke();
}

function wing(g: Context, cache: SpriteCache, side: number, rotation: number, color: string): void {
  g.save();
  g.translate(side * 30, 64);
  g.scale(side, 1);
  g.rotate(rotation);
  cache.draw(g, `wing-${color}`, { x: -14, y: -10, width: 38, height: 50 }, (context) => {
    pen(context);
    feathers(context, color);
  });
  g.restore();
}

function feathers(g: Context, color: string): void {
  g.beginPath();
  g.moveTo(-5, -4);
  g.bezierCurveTo(12, -6, 22, 14, 18, 32);
  g.quadraticCurveTo(13, 33, 11, 27);
  g.quadraticCurveTo(8, 35, 2, 28);
  g.quadraticCurveTo(-3, 32, -6, 23);
  g.bezierCurveTo(-10, 12, -10, 0, -5, -4);
  g.closePath();
  inked(g, color, 3.2);
}

/** Il viso, dal fondo. Solo le pupille si spostano: il resto si conserva già disegnato. */
function face(g: Context, cache: SpriteCache, index: number, pose: HenPose): void {
  const hen = HENS[index]!;
  const laying = stepped(pose.laying);
  if (pose.laying > STRAINED) {
    cache.draw(g, `strain-${laying}`, FACE_BOX, (context) => {
      pen(context);
      strainedFace(context, laying);
    });
    return;
  }
  const blink = stepped(pose.blink, 8);
  hen.eyes.forEach((r, i) => {
    const side = i === 0 ? -1 : 1;
    const x = side * 11;
    cache.draw(g, `eye-${r}-${side}`, FACE_BOX, (context) => {
      ellipse(context, x, 39, r, r + 1);
      inked(context, "#ffffff");
    });
    g.save();
    g.translate(x + pose.lookX * (r - 7), 39.5 + pose.lookY * (r - 6));
    cache.draw(g, "pupil", { x: -7, y: -7, width: 14, height: 14 }, pupil);
    g.restore();
    if (hen.lid || hen.angry || blink) {
      cache.draw(g, `lid-${index}-${side}-${blink}`, FACE_BOX, (context) => {
        pen(context);
        lid(context, hen, side, r, blink);
      });
    }
  });
  cache.draw(g, "beak", FACE_BOX, (context) => {
    pen(context);
    wattles(context);
    beak(context);
  });
}
const STRAINED = 0.45;
const FACE_BOX: Rect = { x: -30, y: 14, width: 60, height: 66 };

function pupil(g: Context): void {
  ellipse(g, 0, 0, 4.8, 5.6);
  g.fillStyle = INK;
  g.fill();
  ellipse(g, -1.5, -2, 1.7, 2);
  g.fillStyle = "#ffffff";
  g.fill();
}

function lid(g: Context, hen: Character, side: number, r: number, blink: number): void {
  const x = side * 11;
  const height = lerp(hen.lid ?? 0, 34, blink);
  if (height > 2) {
    g.save();
    ellipse(g, x, 39, r - 1, r);
    g.clip();
    g.fillStyle = hen.dark;
    g.fillRect(x - 20, 20, 40, height);
    g.fillStyle = INK;
    g.fillRect(x - 20, 19 + height, 40, 3);
    g.restore();
  }
  if (hen.angry) {
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x - side * 7, 30);
    g.lineTo(x + side * 8, 24);
    g.stroke();
  }
}

function wattles(g: Context): void {
  for (const [x, y, tilt] of [[-4, 67, 0.15], [5, 66, -0.15]] as const) {
    ellipse(g, x, y, 4.8, 7.7, tilt);
    inked(g, "#ff3d52", 2.6);
  }
}

function strainedFace(g: Context, laying: number): void {
  for (const side of [-1, 1]) {
    const x = side * 11;
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x + side * 7, 33);
    g.lineTo(x - side * 5, 39);
    g.lineTo(x + side * 7, 45);
    g.stroke();
  }
  wattles(g);
  ellipse(g, 0, 58, 8.5, 5 + 4 * laying);
  inked(g, "#7c1230");
  ellipse(g, 0, 63, 5, 3);
  g.fillStyle = "#ff7e8e";
  g.fill();
  g.beginPath();
  g.moveTo(-12, 53);
  g.quadraticCurveTo(0, 38, 12, 53);
  g.quadraticCurveTo(0, 58, -12, 53);
  inked(g, "#ff9d1c");
}

function beak(g: Context): void {
  g.beginPath();
  g.moveTo(-12, 50);
  g.quadraticCurveTo(0, 40, 12, 50);
  g.quadraticCurveTo(6, 60, 0, 65);
  g.quadraticCurveTo(-6, 60, -12, 50);
  g.closePath();
  inked(g, "#ff9d1c");
  g.beginPath();
  g.moveTo(-10, 52);
  g.quadraticCurveTo(0, 57, 10, 52);
  g.lineWidth = 2.2;
  g.stroke();
  g.fillStyle = "#ffe08a";
  ellipse(g, -4, 48, 3, 1.4, -0.4);
  g.fill();
}

function star(g: Context, x: number, y: number, radius: number): void {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const [angle, r] = [(i * Math.PI) / 4, i % 2 ? radius * 0.28 : radius];
    g.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  g.closePath();
  inked(g, "#fff8b0", 1.8);
}

function basketFront(g: Context): void {
  pen(g);
  const outline = () => {
    g.beginPath();
    g.moveTo(-36, -26);
    g.quadraticCurveTo(0, -10, 36, -26);
    g.lineTo(27, 26);
    g.quadraticCurveTo(0, 37, -27, 26);
    g.closePath();
  };
  outline();
  g.fillStyle = "#e8a04a";
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = "#8a4a1c";
  g.lineWidth = 1.7;
  for (let j = 0; j < 6; j++) {
    for (let i = -5; i < 6; i++) {
      const x = i * 12 + (j % 2 ? 6 : 0);
      const curve = Math.cos(Math.max(-1, Math.min(1, x / 38)) * 1.5) * 6;
      g.beginPath();
      g.roundRect(x - 5.4, -20 + j * 9.4 + curve, 10.8, 7.6, 3);
      g.fillStyle = x > 12 ? "#c87a30" : "#f9c46c";
      g.fill();
      g.stroke();
    }
  }
  g.restore();
  outline();
  g.strokeStyle = INK;
  g.lineWidth = 3.6;
  g.stroke();
  g.beginPath();
  g.moveTo(-38, -27);
  g.quadraticCurveTo(0, -9, 38, -27);
  g.lineWidth = 13;
  g.stroke();
  g.strokeStyle = "#ffd384";
  g.lineWidth = 6.6;
  g.stroke();
}

function pill(g: Context, x: number, y: number, width: number, height: number, color: string, radius = 16): void {
  g.beginPath();
  g.roundRect(x, y, width, height, radius);
  inked(g, color, 3.4);
}

const FACE: Readonly<Record<ButtonState, string>> = { up: "#ff3d6e", over: "#ff6a90", down: "#d92556" };

/** Il gioco come un cartone animato: contorni a inchiostro, colori pieni, galline con un carattere. */
export async function loadCartoon(): Promise<Style> {
  await document.fonts.load(`20px "${FONT}"`);
  return {
    layers: [
      { still: "sky", draw: (g, _, area) => sky(g, area) },
      { draw: clouds },
      { still: "land", draw: land },
    ],
    ink: "#ffffff",
    font: (size) => `${size}px "${FONT}"`,
    wire(g, { x, width }) {
      g.fillStyle = INK;
      g.fillRect(x, WIRE_Y - 2.5, width, 7);
      g.fillStyle = "#8d7fb5";
      g.fillRect(x, WIRE_Y - 1, width, 1.8);
    },
    hen(g, cache, index, pose) {
      const { laying } = pose;
      const hen = HENS[index]!;
      const strained = laying > STRAINED;
      pen(g);
      if (strained) {
        g.strokeStyle = "#ffffff";
        g.lineWidth = 3.5;
        g.beginPath();
        for (const side of [-1, 1]) {
          for (const angle of [-0.55, -0.15, 0.25]) {
            const [x, y] = [side * (56 + laying * 6 + Math.cos(angle) * 6), 48 + angle * 50];
            g.moveTo(x, y);
            g.lineTo(x + side * Math.cos(angle) * 11, y + Math.sin(angle) * 11);
          }
        }
        g.stroke();
      }
      g.translate(0, 128);
      g.scale(1 + laying * 0.1, 1 - laying * 0.1);
      g.translate(0, -128);
      cache.draw(g, `hen-${index}`, { x: -46, y: -4, width: 92, height: 138 }, (context) => henBody(context, hen));
      for (const side of [-1, 1]) wing(g, cache, side, lerp(hen.wing, -1.15, laying), side < 0 ? hen.light : hen.dark);
      face(g, cache, index, pose);
    },
    falling(g, _, kind, speed, time) {
      pen(g);
      g.fillStyle = "rgba(255,255,255,.55)";
      for (const [x, width, length] of [[-12, 4, 60], [0, 5, 86], [12, 4, 54]] as const) {
        const height = length * speed;
        g.beginPath();
        g.roundRect(x - width / 2, -26 - height, width, height, 3);
        g.fill();
      }
      if (kind === "dropping") {
        drop(g, 21, 3.4);
        return;
      }
      egg(g, 0, 0, 21, kind, Math.sin(speed * 8) * 0.2, 3.4);
      if (kind === "normal") return;
      for (const [x, y, r, phase] of [[31, -16, 9, 0], [-30, 14, 7, 2], [26, 22, 5, 4]] as const) {
        star(g, x, y, r * (0.75 + 0.3 * Math.sin(time / 90 + phase)));
      }
    },
    stain(g, cache, name) {
      cache.draw(g, `stain-${name}`, { x: -48, y: -26, width: 96, height: 48 }, (context) => {
        pen(context);
        if (name === "dropping") droppingStain(context);
        else brokenEgg(context, name === "egg1" ? 1 : -1);
      });
    },
    basketBack(g, cache, eggs) {
      cache.draw(g, `basket-back-${eggs}`, { x: -50, y: -56, width: 100, height: 100 }, (context) => {
        pen(context);
        ellipse(context, 4, 31, 44, 8);
        context.fillStyle = "rgba(20,90,30,.4)";
        context.fill();
        ellipse(context, 0, -26, 36, 10);
        inked(context, "#6b3417", 3.4);
        const places = [[0, -33, 0.05], [-16, -29, -0.2], [16, -29, 0.2], [1, -25, 0]] as const;
        eggs.forEach((kind, i) => egg(context, places[i]![0], places[i]![1], 14, kind, places[i]![2]));
      });
    },
    basketFront: (g, cache) => cache.draw(g, "basket-front", { x: -48, y: -38, width: 96, height: 78 }, basketFront),
    foreground() {},
    popup(g, points) {
      g.rotate(-0.1);
      const color = points < 0 ? "#ff5a6e" : points === 1 ? "#ffffff" : points === 5 ? "#c9e2ff" : "#ffe03a";
      write(g, points < 0 ? `−${-points}` : `+${points}`, 0, 14, points === 1 ? 34 : 42, color, "center", 9);
    },
    countdown: (g, text) => write(g, text, 0, 48, 140, "#ffe03a", "center", 20),
    bar(g, cache, { score, time, low, labels, caught }, area) {
      g.fillStyle = "#3d2a78";
      g.fillRect(area.x, BAR_Y, area.width, area.y + area.height - BAR_Y);
      g.fillStyle = "#51399a";
      g.fillRect(area.x, BAR_Y, area.width, 34);
      g.fillStyle = INK;
      g.fillRect(area.x, BAR_Y - 2, area.width, 4);
      pill(g, 14, 530, 148, 50, FACE.up);
      pill(g, 172, 530, 124, 50, low ? "#ffb51c" : "#0fa7d8");
      write(g, labels.score, 27, 562, 19, "#ffffff", "left", 5);
      write(g, score, 151, 566, 30, "#ffffff", "right");
      write(g, labels.time, 185, 562, 19, "#ffffff", "left", 5);
      write(g, time, 286, 566, 30, "#ffffff", "right");
      pill(g, 308, 530, 478, 50, "#291a56");
      caught.forEach(({ item, count }, i) => {
        const x = [332, 424, 510, 606, 724][i]!;
        g.save();
        g.translate(x, 555);
        cache.draw(g, `bar-${item}`, { x: -40, y: -22, width: 80, height: 44 }, (context) => {
          pen(context);
          if (item === "missed") {
            context.scale(0.78, 0.78);
            brokenEgg(context);
          } else if (item === "dropping") drop(context, 17, 2.8);
          else egg(context, 0, 0, 17, item, 0.1, 2.8);
        });
        g.restore();
        write(g, `×${count}`, x + (item === "missed" ? 33 : 19), 564, 23, "#ffffff");
      });
    },
    logo(g, text) {
      const size = 122;
      g.font = `${size}px "${FONT}"`;
      const widths = [...text].map((letter) => g.measureText(letter).width + 5);
      let x = -widths.reduce((sum, width) => sum + width, 0) / 2;
      const letters = [...text].map((letter, i) => {
        const at = x + widths[i]! / 2;
        x += widths[i]!;
        return { letter, at, y: 42 + (i % 2 ? -7 : 5), tilt: i % 2 ? 0.06 : -0.06 };
      });
      g.rotate(-0.05);
      g.textAlign = "center";
      g.lineJoin = "round";
      // Un solo contorno per tutta la scritta: prima l'inchiostro, poi i colori.
      const each = (paint: (letter: string, i: number) => void) => letters.forEach(({ letter, at, y, tilt }, i) => {
        g.save();
        g.translate(at, y);
        g.rotate(tilt);
        paint(letter, i);
        g.restore();
      });
      g.strokeStyle = INK;
      g.lineWidth = 24;
      each((letter) => g.strokeText(letter, 3, 7));
      each((letter) => g.strokeText(letter, 0, 0));
      each((letter, i) => {
        const yellow = text === "EGGchase" ? i < 3 : letter === "j" || i === 0;
        g.fillStyle = yellow ? "#f08a0c" : "#b9c8ee";
        g.fillText(letter, 0, 0);
        g.save();
        g.beginPath();
        g.rect(-size, -size, size * 2, size * 0.78);
        g.clip();
        g.fillStyle = yellow ? "#ffd21f" : "#ffffff";
        g.fillText(letter, 0, 0);
        g.restore();
      });
    },
    heading: (g, text) => write(g, text, 0, 32, 96, "#ffe03a", "center", 18),
    panel(g, { x, y, width, height }) {
      pill(g, x, y, width, height, "#3d2a78", Math.min(20, height / 2));
    },
    button(g, { x, y, width, height }, text, kind, state) {
      const lift = state === "down" ? 0 : 4;
      if (kind === "start") pill(g, x, y + 4, width, height - 4, "#8d1238");
      pill(g, x, y + 4 - lift, width, height - 4, kind === "start" ? FACE[state] : state === "up" ? "#0fa7d8" : "#38c4ee");
      const middle = y + (height - 4) / 2 + 4 - lift;
      if (kind === "link") {
        write(g, text, x + width / 2, middle + 6, 18, "#ffffff", "center", 5);
        return;
      }
      write(g, text, x + width / 2 - 14, middle + 11, 32, "#ffffff", "center", 7);
      polygon(g, [x + width / 2 + 45, middle - 11], [x + width / 2 + 63, middle], [x + width / 2 + 45, middle + 11]);
      inked(g, "#ffffff");
    },
    checkbox(g, x, y, checked, over) {
      pill(g, x - 10, y - 10, 20, 20, over ? "#fff3b0" : "#ffffff", 5);
      if (!checked) return;
      g.strokeStyle = FACE.up;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x - 5, y);
      g.lineTo(x - 1, y + 4.5);
      g.lineTo(x + 6, y - 5);
      g.stroke();
    },
    field: (g, { x, y, width, height }) => pill(g, x, y, width, height, "#ffffff", 8),
    send(g, x, y) {
      ellipse(g, x, y, 18, 18);
      inked(g, FACE.up, 3.4);
      polygon(g, [x - 5, y - 8], [x + 9, y], [x - 5, y + 8]);
      g.fillStyle = "#ffffff";
      g.fill();
    },
  };
}
