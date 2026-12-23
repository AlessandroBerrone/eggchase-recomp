import { clamp, ellipse, lerp, mix, rgb, seeded, shade, type Context, type Rgb } from "../../src/render/remaster/draw.ts";
import { BAKED } from "../../src/render/remaster/hd.ts";

/** Pixel dell'immagine per ogni pixel dell'originale. Con 3.6 lo sfondo è nitido fino al 4K: 2160 pixel per 600. */
const SCENE_SCALE = 3.6;
const SMALL_SCENE_SCALE = 1.8;
const HEN_SCALE = 5;
const HORIZON = 440;
const { x: LEFT, y: TOP, width: SPAN } = BAKED.background;
const RIGHT = LEFT + SPAN;

// Rumore sfumato, per nuvole e rocce.
const table = Float32Array.from({ length: 65536 }, seeded(7));
function noise(x: number, y: number): number {
  const [cellX, cellY] = [Math.floor(x), Math.floor(y)];
  let [u, v] = [x - cellX, y - cellY];
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const value = (a: number, b: number) => table[((b & 255) << 8) | (a & 255)]!;
  return lerp(lerp(value(cellX, cellY), value(cellX + 1, cellY), u), lerp(value(cellX, cellY + 1), value(cellX + 1, cellY + 1), u), v);
}
function layered(x: number, y: number, octaves: number): number {
  let [sum, total, weight] = [0, 0, 0.5];
  for (let i = 0; i < octaves; i++) {
    sum += weight * noise(x, y);
    total += weight;
    weight /= 2;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
  }
  return sum / total;
}

function ridge(x: number): number {
  const peak = (at: number, height: number, width: number) => height * Math.exp(-((Math.abs(x - at) / width) ** 1.25));
  const height = Math.max(peak(445, 96, 95), peak(600, 62, 70), peak(330, 66, 60), peak(720, 48, 80), peak(150, 50, 120), peak(-60, 58, 60), peak(-215, 88, 90), peak(905, 66, 60), peak(1015, 98, 95), 30);
  return 418 - height - (layered(x * 0.045, 3, 5) - 0.5) * 34;
}
function rockHeight(px: number, py: number): number {
  let [sum, weight, x, y] = [0, 1, px * 0.016 + py * 0.008, py * 0.03];
  for (let i = 0; i < 6; i++) {
    sum += weight * (1 - Math.abs(noise(x, y) * 2 - 1));
    weight *= 0.52;
    x = x * 2.05 + 5.3;
    y = y * 2.05 + 1.7;
  }
  return sum;
}
function rockColor(x: number, y: number, top: number): Rgb {
  const [step, here] = [0.7, rockHeight(x, y)];
  const light = clamp(0.52 + ((rockHeight(x + step, y) - here) / step) * 3.4 + ((rockHeight(x, y + step) - here) / step) * 1.6);
  const depth = (y - top) * 2;
  const snow = clamp((0.62 - depth / 75 + (layered(x * 0.07, y * 0.1, 4) - 0.5) * 1.5 + (light - 0.5) * 0.35) * 5);
  const color = mix(mix([38, 52, 80], [134, 146, 168], light), mix([124, 152, 200], [255, 253, 247], clamp(light * 1.35)), snow);
  return mix(color, [164, 192, 222], 0.16 + clamp(depth / 110) * 0.42);
}
function skyColor(x: number, y: number): Rgb {
  // Sopra il quadro dell'originale il blu scurisce più piano e le nuvole si diradano: l'ultima riga deve potersi allungare.
  const t = y < 0 ? y / 1200 : y / 420;
  const clear = clamp((y - TOP) / 90);
  const blue = t < 0.55 ? mix([36, 92, 176], [96, 156, 222], t / 0.55) : mix([96, 156, 222], [206, 227, 243], (t - 0.55) / 0.45);
  const warp = layered(x * 0.004 + 3, y * 0.006, 4) * 2.2;
  const [u, v] = [x * 0.0042 + y * 0.0022 + warp, y * 0.0105 - x * 0.0028 + warp * 0.7];
  const density = layered(u, v, 7);
  const cover = clamp((density - 0.47) * 3.6);
  const light = clamp(0.72 + (density - layered(u - 0.05, v - 0.09, 5)) * 6);
  return mix(blue, mix([158, 184, 216], [255, 254, 250], light), cover * cover * (3 - 2 * cover) * 0.9 * clear);
}

function skyAndMountains(g: Context): void {
  const scale = g.canvas.width / SPAN;
  const [width, height] = [SPAN * scale, (HORIZON - TOP) * scale];
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(width, height);
  for (let x = 0; x < width; x++) {
    const px = LEFT + x / scale;
    const top = ridge(px);
    for (let y = 0; y < height; y++) {
      const py = TOP + y / scale;
      image.data.set([...(py > top ? rockColor(px, py, top) : skyColor(px, py)), 255], (y * width + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  g.drawImage(canvas, LEFT, TOP, SPAN, HORIZON - TOP);
  g.save();
  g.globalCompositeOperation = "screen";
  g.fillStyle = shade(g.createRadialGradient(60, -40, 10, 60, -40, 520), [0, "rgba(255,244,214,.55)"], [1, "rgba(255,244,214,0)"]);
  g.fillRect(LEFT, TOP, SPAN, HORIZON - TOP);
  g.restore();
}

function pine(g: Context, random: () => number, x0: number, top: number, base: number, width: number, count: number, haze: number): void {
  const height = base - top;
  const air: Rgb = [150, 184, 214];
  g.fillStyle = rgb(mix([52, 38, 28], air, haze));
  g.beginPath();
  g.moveTo(x0, top);
  g.lineTo(x0 + width * 0.045, base + 6);
  g.lineTo(x0 - width * 0.045, base + 6);
  g.fill();
  g.lineCap = "round";
  g.lineWidth = 0.55 + width * 0.0022;
  const branches = Array.from({ length: count }, (_, i) => ({ t: (i / count) ** 0.8, near: random(), turn: random() * 2 - 1 }))
    .sort((a, b) => b.t - a.t + (a.near - b.near) * 0.09);
  for (const { t, near, turn } of branches) {
    const side = turn < 0 ? -1 : 1;
    const spread = Math.min(1, Math.abs(turn) + 0.04);
    const reach = width * 0.5 * (0.03 + 0.97 * t ** 0.9) * (0.66 + 0.5 * noise(t * 19, x0)) * (0.55 + 0.45 * spread + 0.1 * random());
    const length = reach * spread ** 0.45;
    const facing = 1 - spread;
    const droop = length * (0.16 + 0.16 * t) + facing * reach * 0.36;
    const root = x0 + (random() - 0.5) * width * 0.13 * t;
    const y0 = top + 4 + t * height * 0.95;
    const steps = Math.max(5, Math.floor(length * 0.95 + facing * reach * 0.35));
    for (let i = 0; i < steps; i++) {
      const u = (i + random() * 0.6) / steps;
      const [x, y] = [root + side * length * u, y0 + droop * u ** 1.25 - length * 0.2 * u ** 3];
      const light = clamp(0.1 + 0.36 * near - side * spread * 0.2 + u * 0.42 + (random() - 0.5) * 0.22);
      const green = light < 0.5 ? mix([8, 24, 22], [28, 64, 42], light * 2) : mix([28, 64, 42], [128, 158, 84], (light - 0.5) * 2);
      const needle = (2.2 + width * 0.021) * (1.15 - u * 0.35);
      g.strokeStyle = rgb(mix(green, air, haze));
      g.beginPath();
      for (const fan of [-1, -0.35, 0.35, 1]) {
        const angle = (side > 0 ? 0 : Math.PI) + (fan * 0.85 + 0.35) * side + (random() - 0.5) * 0.5;
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(angle) * needle, y + Math.sin(angle) * needle + 0.7);
      }
      g.stroke();
    }
  }
}

function leafyTree(g: Context, random: () => number): void {
  const wood: [number, number, number, number, number][] = [];
  const grow = (x: number, y: number, angle: number, length: number, width: number, depth: number) => {
    const [endX, endY] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
    wood.push([x, y, endX, endY, width]);
    if (depth === 0) return;
    for (const turn of depth > 3 ? [-0.52, 0.08, 0.55] : [-0.45, 0.42]) {
      grow(endX, endY, angle + turn + (random() - 0.5) * 0.25, length * (0.7 + random() * 0.12), width * 0.62, depth - 1);
    }
  };
  grow(690, 432, -1.6, 66, 15, 5);
  const cluster = (cx: number, cy: number, radius: number, back: boolean) => {
    for (let i = radius * radius * (back ? 0.45 : 0.62); i > 0; i--) {
      const [angle, r] = [random() * Math.PI * 2, Math.sqrt(random())];
      const [x, y] = [Math.cos(angle) * r, Math.sin(angle) * r];
      const light = clamp((back ? 0.12 : 0.42) - x * 0.24 - y * 0.34 + (random() - 0.5) * 0.36);
      g.fillStyle = rgb(light < 0.5 ? mix([18, 42, 18], [62, 104, 34], light * 2) : mix([62, 104, 34], [186, 206, 88], (light - 0.5) * 2));
      ellipse(g, cx + x * radius * (1 + 0.14 * noise(angle * 3, cx)), cy + y * radius * 0.82, 2.1 + random() * 0.9, 1.1 + random() * 0.5, random() * Math.PI);
      g.fill();
    }
  };
  const clusters = Array.from({ length: 46 }, () => {
    const [angle, r] = [random() * Math.PI * 2, Math.sqrt(random())];
    return { x: 684 + Math.cos(angle) * r * 112, y: 262 + Math.sin(angle) * r * 92, radius: 22 + random() * 16 };
  }).sort((a, b) => b.y - a.y);
  for (const { x, y, radius } of clusters.slice(0, 30)) cluster(x, y + 5, radius, true);
  g.lineCap = "round";
  for (const [x, y, endX, endY, width] of wood) {
    const length = Math.hypot(endX - x, endY - y);
    const [nx, ny] = [((y - endY) / length) * (width / 2), ((endX - x) / length) * (width / 2)];
    g.strokeStyle = shade(g.createLinearGradient(x + nx, y + ny, x - nx, y - ny), [0, "#5c4f40"], [1, "#d3c6ae"]);
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(endX, endY);
    g.stroke();
  }
  for (const { x, y, radius } of clusters) cluster(x, y - 6, radius * 0.8, false);
}

function meadow(g: Context, random: () => number): void {
  g.fillStyle = "#2f6a1c";
  g.fillRect(LEFT, 418, SPAN, 182);
  for (let y = 420; y < 606; y += 1.15) {
    const t = (y - 412) / 190;
    for (let i = (150 - t * 70) * (SPAN / 800); i > 0; i--) {
      const [x, height, width] = [lerp(LEFT - 10, RIGHT + 10, random()), (10 + t * 62) * (0.55 + random() * 0.75), 0.7 + t * 2.3];
      const [bend, light] = [(random() - 0.5) * height * 0.62, random()];
      const tip = mix(mix([84, 150, 32], [206, 226, 84], light), [60, 130, 40], noise(x * 0.012, y * 0.03) * 0.55);
      const root = mix([22, 66, 16], [46, 100, 24], light);
      g.fillStyle = shade(g.createLinearGradient(0, y, 0, y - height), [0, rgb(root)], [0.45, rgb(mix(root, tip, 0.55))], [1, rgb(tip)]);
      g.beginPath();
      g.moveTo(x - width / 2, y);
      g.quadraticCurveTo(x - width * 0.3 + bend * 0.2, y - height * 0.6, x + bend, y - height);
      g.quadraticCurveTo(x + width * 0.6 + bend * 0.25, y - height * 0.55, x + width / 2, y);
      g.fill();
    }
  }
}

function background(g: Context): void {
  const random = seeded(3);
  skyAndMountains(g);
  pine(g, random, 412, 286, 424, 96, 230, 0.2);
  pine(g, random, 300, 330, 424, 62, 150, 0.26);
  pine(g, random, 560, 350, 424, 50, 130, 0.3);
  pine(g, random, 506, 364, 424, 40, 110, 0.33);
  pine(g, random, 46, 208, 428, 128, 330, 0.08);
  pine(g, random, 197, 76, 432, 232, 620, 0);
  leafyTree(g, random);
  // Gli abeti che si vedono solo sugli schermi larghi.
  const sides = seeded(11);
  pine(g, sides, -70, 336, 424, 58, 140, 0.28);
  pine(g, sides, -262, 344, 424, 52, 130, 0.3);
  pine(g, sides, 872, 340, 424, 54, 130, 0.29);
  pine(g, sides, 1078, 330, 424, 60, 150, 0.27);
  pine(g, sides, -212, 226, 428, 120, 310, 0.1);
  pine(g, sides, 1032, 250, 428, 104, 280, 0.12);
  pine(g, sides, -128, 128, 431, 190, 520, 0.02);
  pine(g, sides, 938, 110, 431, 204, 560, 0.02);
  meadow(g, random);
}

function plume(g: Context, random: () => number, x: number, y: number, light: number, length: number, angle: number): void {
  const l = clamp(light + (random() - 0.5) * 0.26);
  g.strokeStyle = rgb(l < 0.5 ? mix([92, 100, 124], [196, 200, 212], l * 2) : mix([196, 200, 212], [255, 253, 246], (l - 0.5) * 2), 0.92);
  g.lineWidth = 0.75 + random() * 0.6;
  const a = angle + (random() - 0.5) * 0.7;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + Math.cos(a) * length * 0.5, y + Math.sin(a) * length * 0.5, x + Math.cos(a + 0.25 * (random() - 0.5)) * length, y + Math.sin(a) * length);
  g.stroke();
}

/** Altezza e mezza larghezza della sagoma. */
const PROFILE = [[24, 9], [30, 14], [38, 15.5], [46, 15], [54, 18], [64, 24], [76, 29], [88, 30], [98, 27], [106, 20], [112, 9]] as const;
function halfWidth(y: number): number {
  const i = PROFILE.findIndex(([at]) => y <= at);
  if (i <= 0) return i === 0 ? PROFILE[0][1] : 5;
  const [[y0, w0], [y1, w1]] = [PROFILE[i - 1]!, PROFILE[i]!];
  return lerp(w0, w1, (y - y0) / (y1 - y0));
}

function body(g: Context): void {
  const random = seeded(50);
  for (const [x, y, rx, ry, rotation] of [[-7, 19, 4.2, 7, -0.45], [7, 19.5, 4, 6.5, 0.5], [0, 15, 5, 9.5, 0]] as const) {
    g.save();
    g.translate(x, y);
    g.rotate(rotation);
    g.fillStyle = shade(g.createRadialGradient(-1.5, -4, 0.5, 0, 0, ry * 1.1), [0, "#ff9a86"], [0.35, "#e2281f"], [1, "#7d0a0c"]);
    ellipse(g, 0, 0, rx, ry);
    g.fill();
    g.restore();
  }
  g.fillStyle = "#b9bfcc";
  g.beginPath();
  for (const [y, w] of PROFILE) g.lineTo(w, y);
  for (const [y, w] of PROFILE.toReversed()) g.lineTo(-w, y);
  g.fill();
  const plumes = Array.from({ length: 7200 }, () => ({ y: 22 + random() * 90, u: random() * 2 - 1 })).sort((a, b) => b.y - a.y);
  for (const { y, u } of plumes) {
    const v = (y - 24) / 88;
    const neck = y > 47 && y < 58 ? -0.16 : y >= 58 && y < 76 ? 0.08 : 0;
    const light = 0.76 - u * 0.34 - u * u * 0.26 - clamp((v - 0.62) * 1.9) * 0.5 + neck;
    plume(g, random, u * halfWidth(y), y, light, 5 + 4 * v + (Math.abs(u) > 0.85 ? 2 : 0), Math.PI / 2 - u * 0.55);
  }
}

function wing(g: Context, side: number): void {
  const random = seeded(60 + side);
  g.fillStyle = "rgba(50,58,84,.35)";
  ellipse(g, -side * 3, 20, 10, 20);
  g.fill();
  const plumes = Array.from({ length: 2300 }, () => {
    const [angle, r] = [random() * Math.PI * 2, Math.sqrt(random())];
    return { x: Math.cos(angle) * r * 9.5, y: Math.sin(angle) * r * 19 + 18 };
  }).sort((a, b) => b.y - a.y);
  for (const { x, y } of plumes) {
    const u = x / 9.5;
    plume(g, random, x, y, 0.78 - u * 0.3 - (side > 0 ? 0.1 : 0) - (y / 40) * 0.36, 6 + y * 0.09, Math.PI / 2 - u * 0.35);
  }
}

const PAINTERS = { background, "background-small": background, body, wingLeft: (g: Context) => wing(g, -1), wingRight: (g: Context) => wing(g, 1) };

function bake(name: keyof typeof PAINTERS): string {
  const scene = name === "background" || name === "background-small";
  const { x, y, width, height } = BAKED[scene ? "background" : name];
  const scale = name === "background" ? SCENE_SCALE : scene ? SMALL_SCENE_SCALE : HEN_SCALE;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  g.translate(-x, -y);
  PAINTERS[name](g);
  return canvas.toDataURL("image/webp", scene ? 0.82 : 0.9);
}

Object.assign(window, { bake });
