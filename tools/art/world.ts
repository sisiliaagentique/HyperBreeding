/**
 * Ground tiles, decorations, buildings and conveyors — drawn procedurally with
 * the HyperBreeding palette (see ART_BIBLE.md). 16 px grid, top-down with a
 * slight front face on buildings, light from the top-left.
 */
import { PixelCanvas, darken, hash, lighten } from "./pixel";

export const P = {
  ink: "#16130f",
  steel: ["#2a2e33", "#3c4148", "#5b626b", "#8a929b", "#c3c9cf"],
  rust: ["#3e1f14", "#5a2e1c", "#8a4a26", "#b8692f"],
  concrete: ["#3a3936", "#4a4845", "#6b6863", "#8f8b84", "#b3aea5"],
  soil: ["#2a1f17", "#3a2a1e", "#5a4230", "#7a5c40"],
  grass: ["#262f1e", "#2f3b24", "#3c4a2b", "#46552f", "#5f6e3a"],
  dead: ["#4a452c", "#5e5636", "#756a42"],
  water: ["#17282c", "#1f3338", "#2e4a50", "#4a6a6e"],
  mud: ["#2b241c", "#3a3024", "#4a3d2c"],
  hazard: "#d9a632",
  red: "#b33a32",
  cyan: "#3fb6c8",
  cream: "#e8e2d4",
  brick: ["#4a2620", "#6a3428", "#86453a"],
  green: ["#2e4a2e", "#3f6a3a", "#5c8a4a"],
  white: ["#9aa4a8", "#c9d1d4", "#e8eef0"],
};

export const T = 16;

/** 0.5 ground palette: a living countryside around the industrial yards. */
const G = {
  grass: ["#3d7a34", "#4b8f3a", "#5aa444", "#6fba4e", "#8fd05e", "#2f6429"],
  meadow: ["#8a9a3a", "#a3ad44", "#bcbf55", "#7d8a34", "#d4cf6a"],
  soil: ["#5e3d24", "#7a5030", "#93643c", "#a8784a"],
  water: ["#1f5a86", "#2a6fa0", "#3a86b8", "#8fd0f0", "#5aa6d4"],
  mud: ["#4a3a28", "#5c4830", "#6e5838"],
  path: ["#b89a6a", "#a68858", "#c9ae7e", "#8f7448"],
  flowers: ["#ff5a6a", "#ffd23a", "#ff9ad2", "#ffffff", "#9a7aff", "#ff8a3a"],
};

/** Ground types in the same order as the Ground enum (src/world/map.ts). */
export function groundTile(type: number, variant: number): PixelCanvas {
  const c = new PixelCanvas(T, T);
  const s = type * 97 + variant * 13 + 1;
  const fill = (cols: string[], dens: number[]) => {
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const h = hash(x, y, s);
        let idx = 0;
        for (let k = 0; k < dens.length; k++) if (h < dens[k]) idx = k + 1;
        c.set(x, y, cols[Math.min(cols.length - 1, idx)]);
      }
  };
  switch (type) {
    case 0: // grass
      fill([G.grass[2], G.grass[1], G.grass[3], G.grass[0]], [0.45, 0.18, 0.05]);
      for (let i = 0; i < 6; i++) {
        const x = Math.floor(hash(i, 1, s) * 15);
        const y = Math.floor(hash(i, 2, s) * 14) + 1;
        c.set(x, y, G.grass[4]);
        c.set(x, y - 1, G.grass[3]);
      }
      if (variant === 3) for (let i = 0; i < 3; i++) c.set(Math.floor(hash(i, 5, s) * 15), Math.floor(hash(i, 6, s) * 15), G.flowers[i % 3]);
      break;
    case 1: // dirt
      fill([G.soil[2], G.soil[1], G.soil[3], G.soil[0]], [0.4, 0.12, 0.04]);
      break;
    case 2: // mud
      fill([G.mud[1], G.mud[0], G.mud[2]], [0.35, 0.1]);
      for (let i = 0; i < 2; i++) {
        const x = Math.floor(hash(i, 7, s) * 12) + 2;
        const y = Math.floor(hash(i, 8, s) * 12) + 2;
        c.rect(x, y, 3, 1, G.water[1]);
        c.set(x + 1, y, G.water[3]);
      }
      break;
    case 3: // concrete slab
      fill([P.concrete[2], P.concrete[1], P.concrete[3]], [0.25, 0.05]);
      c.hline(0, 0, T, P.concrete[1]);
      c.vline(0, 0, T, P.concrete[1]);
      if (variant === 1) {
        // crack
        let x = 4;
        for (let y = 3; y < 12; y++) {
          c.set(x, y, P.concrete[0]);
          if (hash(y, 3, s) < 0.5) x++;
        }
      }
      if (variant === 2) c.rect(9, 9, 3, 2, darken(P.concrete[2], 0.25)); // oil stain
      break;
    case 4: // gravel
      fill([P.concrete[2], P.concrete[1], P.concrete[3], P.soil[2]], [0.45, 0.2, 0.08]);
      break;
    case 5: // pond water
      fill([G.water[1], G.water[2], G.water[0], G.water[4]], [0.35, 0.1, 0.04]);
      for (let i = 0; i < 2; i++) {
        const x = Math.floor(hash(i, variant + 3, s) * 11) + 2;
        const y = Math.floor(hash(i, variant + 9, s) * 13) + 1;
        c.hline(x, y, 3, G.water[3]);
      }
      break;
    case 6: // farm track (warm sand with ruts)
      fill([G.path[0], G.path[1], G.path[2]], [0.35, 0.1]);
      c.hline(0, 4, T, G.path[3]);
      c.hline(0, 11, T, G.path[3]);
      break;
    case 7: // meadow (tall golden grass)
      fill([G.meadow[1], G.meadow[0], G.meadow[2], G.meadow[3]], [0.4, 0.15, 0.06]);
      for (let i = 0; i < 4; i++) {
        const x = Math.floor(hash(i, 11, s) * 15);
        const y = Math.floor(hash(i, 12, s) * 13) + 2;
        c.vline(x, y - 2, 3, G.meadow[4]);
      }
      break;
  }
  return c;
}

export const DECOR_KINDS = 10;

/** Decorations: 1 grass tuft, 2 red/yellow flowers, 3 rusty can, 4 stone, 5 scrap,
 *  6 tyre, 7 pink/white flowers, 8 bush, 9 mushrooms, 10 water lily */
export function decorTile(kind: number): PixelCanvas {
  const c = new PixelCanvas(T, T);
  const flower = (x: number, y: number, petal: string, heart: string) => {
    c.vline(x, y + 1, 3, G.grass[0]);
    c.set(x - 1, y, petal);
    c.set(x + 1, y, petal);
    c.set(x, y - 1, petal);
    c.set(x, y + 1, petal);
    c.set(x, y, heart);
  };
  switch (kind) {
    case 1:
      for (const [x, h] of [[5, 4], [7, 6], [9, 5], [11, 3]]) c.vline(x, 14 - h, h, G.grass[4]);
      for (const [x, h] of [[6, 3], [10, 4]]) c.vline(x, 14 - h, h, G.grass[3]);
      break;
    case 2:
      flower(4, 8, G.flowers[0], G.flowers[1]);
      flower(10, 6, G.flowers[1], G.flowers[5]);
      flower(8, 11, G.flowers[0], G.flowers[3]);
      break;
    case 7:
      flower(5, 7, G.flowers[2], G.flowers[1]);
      flower(11, 9, G.flowers[3], G.flowers[1]);
      flower(7, 12, G.flowers[4], G.flowers[3]);
      break;
    case 8: {
      // round bush with berries
      c.ellipse(8, 10, 6, 4, G.grass[0]);
      c.ellipse(7, 9, 5, 3, G.grass[2]);
      c.ellipse(6, 8, 2, 1, G.grass[4]);
      for (const [x, y] of [[4, 10], [9, 8], [11, 11], [7, 12]]) c.set(x, y, G.flowers[0]);
      c.outline(P.ink);
      break;
    }
    case 9:
      for (const [x, y, r] of [[6, 10, 2], [10, 12, 1]]) {
        c.vline(x, y, 3, "#efe6d4");
        c.ellipse(x, y, r + 1, 1, "#d23a32");
        c.set(x - 1, y - 1, "#ffffff");
      }
      c.outline(P.ink);
      break;
    case 10:
      c.ellipse(8, 9, 4, 2, "#3f9a4a");
      c.set(8, 9, G.water[1]);
      c.set(9, 9, G.water[1]);
      c.set(6, 8, "#6fca6a");
      c.rect(10, 7, 2, 2, G.flowers[2]);
      c.set(10, 7, "#ffffff");
      break;
    case 3:
      c.rect(6, 9, 4, 5, P.rust[2]);
      c.rect(6, 9, 4, 1, P.rust[3]);
      c.vline(9, 10, 4, P.rust[1]);
      c.outline(P.ink);
      break;
    case 4:
      c.ellipse(8, 11, 3, 2, P.concrete[2]);
      c.set(7, 10, P.concrete[4]);
      c.outline(P.ink);
      break;
    case 5:
      c.rect(4, 11, 6, 2, P.steel[2]);
      c.rect(8, 9, 2, 4, P.rust[2]);
      c.set(4, 11, P.steel[3]);
      c.outline(P.ink);
      break;
    case 6:
      c.ellipse(8, 11, 4, 3, P.steel[0]);
      c.ellipse(8, 11, 1, 1, P.grass[2]);
      c.outline(P.ink);
      break;
  }
  return c;
}

// ───────────────────────────── building helpers ─────────────────────────────

function fence(c: PixelCanvas, w: number, h: number, post: string, rail: string) {
  for (let x = 0; x < w; x++) {
    c.set(x, 1, rail);
    c.set(x, h - 2, rail);
    c.set(x, h - 4, rail);
  }
  for (let y = 1; y < h - 1; y++) {
    c.set(0, y, rail);
    c.set(w - 1, y, rail);
  }
  for (let x = 0; x < w; x += 4) {
    c.rect(x, 0, 1, 3, post);
    c.rect(x, h - 5, 1, 5, post);
  }
  for (let y = 0; y < h; y += 4) {
    c.rect(0, y, 1, 2, post);
    c.rect(w - 1, y, 1, 2, post);
  }
  c.rect(w - 1, h - 5, 1, 5, post);
}

function shed(c: PixelCanvas, x: number, y: number, w: number, h: number, roof: string[], wall: string[], seed: number) {
  const roofH = Math.ceil(h * 0.6);
  // corrugated roof
  for (let j = 0; j < roofH; j++) for (let i = 0; i < w; i++) c.set(x + i, y + j, i % 2 === 0 ? roof[1] : roof[2]);
  c.hline(x, y, w, roof[3] ?? lighten(roof[2], 0.2));
  // rust streaks
  for (let i = 0; i < w; i++) if (hash(i, seed, 5) < 0.25) c.vline(x + i, y + 1, Math.floor(hash(i, seed, 6) * roofH), P.rust[1]);
  // front wall
  c.rect(x, y + roofH, w, h - roofH, wall[1]);
  c.hline(x, y + roofH, w, wall[0]);
  c.frame(x - 1, y - 1, w + 2, h + 2, P.ink);
}

function shadowBottom(c: PixelCanvas) {
  // subtle drop shadow on the last row inside the footprint
  for (let x = 1; x < c.w - 1; x++) if (c.alpha(x, c.h - 1) === 0) c.set(x, c.h - 1, "#000000", 70);
}

function smokestack(c: PixelCanvas, x: number, y: number, h: number) {
  c.rect(x, y, 3, h, P.brick[1]);
  c.vline(x, y, h, P.brick[2]);
  c.rect(x - 1, y, 5, 2, P.steel[1]);
  c.frame(x - 1, y - 1, 5, h + 1, P.ink);
}

function pipe(c: PixelCanvas, x: number, y: number, len: number, horizontal: boolean) {
  for (let i = 0; i < len; i++) {
    const [px, py] = horizontal ? [x + i, y] : [x, y + i];
    c.set(px, py, P.steel[3]);
    c.set(horizontal ? px : px + 1, horizontal ? py + 1 : py, P.steel[1]);
  }
}

function hazardStripe(c: PixelCanvas, x: number, y: number, w: number) {
  for (let i = 0; i < w; i++) c.set(x + i, y, (i >> 1) % 2 === 0 ? P.hazard : P.ink);
}

export function buildingSprite(type: string, w: number, h: number): PixelCanvas {
  const W = w * T;
  const H = h * T;
  const c = new PixelCanvas(W, H);
  const seed = type.length * 31;
  switch (type) {
    case "coop": {
      c.noise(1, 1, W - 2, H - 2, P.soil[2], "#9a8452", 0.18, seed); // straw on dirt
      fence(c, W, H, P.steel[1], P.steel[3]);
      shed(c, 3, 3, 18, 14, [P.rust[0], P.rust[1], P.rust[2], P.rust[3]], [P.brick[0], P.brick[1]], seed);
      c.rect(9, 12, 6, 5, P.ink); // hatch
      c.rect(10, 13, 4, 4, "#1d1712");
      c.rect(27, 30, 8, 3, P.steel[2]); // feeder
      c.hline(27, 30, 8, P.steel[3]);
      c.rect(28, 31, 6, 1, P.hazard);
      break;
    }
    case "pen": {
      c.noise(1, 1, W - 2, H - 2, P.concrete[2], P.concrete[1], 0.3, seed);
      for (let y = 8; y < H; y += 8) c.hline(1, y, W - 2, P.concrete[1]);
      fence(c, W, H, P.steel[0], P.steel[3]);
      // trough
      c.rect(4, 4, 24, 4, P.steel[2]);
      c.hline(4, 4, 24, P.steel[4]);
      c.rect(5, 5, 22, 2, "#6a7a3a");
      c.frame(3, 3, 26, 6, P.ink);
      // water tank
      c.rect(51, 4, 9, 10, P.steel[1]);
      c.vline(52, 5, 8, P.steel[3]);
      c.frame(50, 3, 11, 12, P.ink);
      hazardStripe(c, 51, 12, 9);
      break;
    }
    case "exotic": {
      c.noise(1, 1, W - 2, H - 2, P.soil[3], P.grass[3], 0.35, seed);
      c.ellipse(18, 40, 12, 7, P.water[2]);
      c.ellipse(16, 39, 8, 4, P.water[3]);
      fence(c, W, H, P.steel[1], P.cyan);
      // heat lamps
      for (const x of [44, 54]) {
        c.vline(x, 4, 10, P.steel[3]);
        c.rect(x - 2, 3, 5, 2, P.steel[1]);
        c.set(x, 5, "#ffb36b");
        c.set(x - 1, 5, "#ff7a3a");
      }
      break;
    }
    case "lab": {
      c.rect(0, 0, W, H, P.white[1]);
      c.noise(2, 2, W - 4, H - 4, P.white[1], P.white[2], 0.2, seed);
      for (let y = 10; y < H - 2; y += 6) c.hline(2, y, W - 4, P.white[0]);
      c.rect(0, 0, W, 8, P.steel[2]);
      c.hline(0, 0, W, P.steel[4]);
      for (let x = 3; x < W - 3; x += 8) c.rect(x, 2, 5, 4, P.cyan);
      hazardStripe(c, 0, H - 2, W);
      c.frame(0, 0, W, H, P.ink);
      c.rect(W / 2 - 4, H - 10, 8, 8, P.steel[1]);
      c.rect(W / 2 - 3, H - 9, 6, 6, "#2a8a9a");
      break;
    }
    case "warehouse": {
      for (let y = 0; y < 30; y++) for (let x = 0; x < W; x++) c.set(x, y, x % 3 === 0 ? P.steel[1] : x % 3 === 1 ? P.steel[2] : P.steel[3]);
      for (let x = 0; x < W; x++) if (hash(x, 9, seed) < 0.3) c.vline(x, 2 + Math.floor(hash(x, 3) * 10), 6, P.rust[1]);
      c.hline(0, 0, W, P.steel[4]);
      c.rect(0, 30, W, H - 30, P.concrete[1]);
      c.rect(10, 32, 28, 14, P.steel[1]);
      for (let y = 33; y < 46; y += 2) c.hline(11, y, 26, P.steel[2]);
      hazardStripe(c, 10, 46, 28);
      c.frame(0, 0, W, H - 1, P.ink);
      c.rect(2, 33, 5, 4, P.hazard);
      break;
    }
    case "egg_packer": {
      c.rect(0, 4, W, H - 6, P.steel[2]);
      c.hline(0, 4, W, P.steel[4]);
      c.rect(2, 16, W - 4, 6, P.steel[0]); // belt
      for (let x = 3; x < W - 3; x += 3) c.set(x, 18, P.steel[3]);
      for (const x of [5, 13, 21]) {
        c.rect(x, 15, 5, 3, "#b08a5a");
        c.hline(x, 15, 5, "#d2b07a");
      }
      c.rect(4, 6, 10, 7, P.steel[1]);
      c.rect(5, 7, 4, 3, P.cyan);
      c.rect(18, 6, 10, 7, P.hazard);
      c.rect(19, 8, 8, 3, P.ink);
      c.frame(0, 3, W, H - 4, P.ink);
      break;
    }
    case "dairy": {
      c.rect(0, 10, W, H - 12, P.white[0]);
      c.frame(0, 10, W, H - 11, P.ink);
      for (const x of [3, 17, 31]) {
        c.rect(x, 1, 12, 22, P.steel[3]);
        c.vline(x + 2, 2, 20, P.steel[4]);
        c.vline(x + 10, 2, 20, P.steel[1]);
        c.rect(x, 1, 12, 2, P.steel[4]);
        c.frame(x - 1, 0, 14, 24, P.ink);
      }
      pipe(c, 2, 25, W - 4, true);
      c.rect(20, 27, 8, 4, P.cyan);
      break;
    }
    case "textile_mill": {
      // sawtooth roof
      for (let x = 0; x < W; x++) {
        const tooth = x % 12;
        const top = 4 + Math.floor(tooth / 2);
        for (let y = top; y < 30; y++) c.set(x, y, tooth < 3 ? "#8ab6c4" : y < top + 2 ? P.steel[3] : P.steel[2]);
      }
      c.rect(0, 30, W, H - 32, P.brick[1]);
      for (let y = 32; y < H - 2; y += 3) for (let x = (y % 6 === 2 ? 0 : 3); x < W; x += 6) c.hline(x, y, 5, P.brick[2]);
      for (const x of [6, 20, 34]) {
        c.rect(x, 34, 6, 6, P.ink);
        c.rect(x + 1, 35, 4, 4, "#d9a632");
      }
      smokestack(c, 40, 0, 26);
      c.frame(0, 3, W, H - 4, P.ink);
      break;
    }
    case "biogas": {
      c.rect(0, 24, W, H - 25, P.concrete[2]);
      c.ellipse(16, 22, 13, 12, P.green[1]);
      c.ellipse(13, 18, 7, 6, P.green[2]);
      c.ellipse(16, 22, 13, 12, P.green[1]);
      for (let y = 10; y < 34; y += 4) for (let x = 3; x < 30; x++) if (c.get(x, y)?.[3]) c.set(x, y, P.green[0]);
      c.ellipse(12, 16, 3, 2, P.green[2]);
      pipe(c, 30, 20, 14, true);
      c.rect(38, 10, 8, 24, P.steel[2]);
      c.vline(39, 11, 22, P.steel[4]);
      c.rect(39, 8, 6, 2, P.red);
      hazardStripe(c, 0, H - 3, W);
      c.outline(P.ink);
      break;
    }
    case "slaughterhouse": {
      c.rect(0, 6, W, H - 8, P.concrete[2]);
      c.noise(0, 6, W, 18, P.concrete[3], P.concrete[2], 0.3, seed);
      c.hline(0, 6, W, P.concrete[4]);
      c.rect(0, 24, W, H - 26, P.concrete[1]);
      c.rect(14, 30, 20, 16, P.steel[1]);
      for (let y = 31; y < 46; y += 2) c.hline(15, y, 18, P.steel[2]);
      hazardStripe(c, 14, 46, 20);
      for (const x of [4, 38]) c.rect(x, 12, 6, 3, P.steel[0]);
      smokestack(c, 40, 0, 16);
      c.frame(0, 5, W, H - 6, P.ink);
      break;
    }
    case "collector": {
      c.rect(2, 4, 12, 11, P.steel[2]);
      c.hline(2, 4, 12, P.steel[4]);
      c.ellipse(8, 8, 3, 3, P.steel[0]);
      c.ellipse(8, 8, 1, 1, P.cyan);
      hazardStripe(c, 2, 13, 12);
      c.frame(1, 3, 14, 13, P.ink);
      break;
    }
    case "shipping_dock": {
      c.rect(0, 0, W, H, P.concrete[1]);
      c.noise(0, 0, W, H, P.concrete[1], P.concrete[2], 0.25, seed);
      c.rect(2, 2, W - 4, 14, P.steel[1]);
      for (let y = 3; y < 15; y += 2) c.hline(3, y, W - 6, P.steel[2]);
      hazardStripe(c, 2, 16, W - 4);
      for (const [x, y] of [[4, 20], [12, 22], [20, 20]]) {
        c.rect(x, y, 7, 7, "#8a6a44");
        c.hline(x, y, 7, "#b08a5a");
        c.vline(x + 3, y, 7, "#5a4230");
        c.frame(x - 1, y - 1, 9, 9, P.ink);
      }
      c.frame(0, 0, W, H, P.ink);
      break;
    }
    case "down_workshop": {
      // tin-roofed workshop with a feather-filled glass hopper and a press
      shed(c, 1, 1, W - 2, 18, ["", P.rust[1], P.rust[2]], [P.concrete[1], P.concrete[0]], seed);
      c.rect(0, 18, W, H - 19, P.concrete[0]);
      c.hline(0, 18, W, P.concrete[1]);
      // hopper with down tufts
      c.rect(3, 6, 10, 10, "#cfd6dc");
      c.frame(2, 5, 12, 12, P.ink);
      for (let i = 0; i < 14; i++) c.set(4 + Math.floor(hash(i, 2, seed) * 8), 8 + Math.floor(hash(i, 7, seed) * 7), i % 3 ? "#f4f0e6" : "#bfb8ac");
      c.rect(6, 16, 4, 4, P.steel[1]);
      // press + folded quilts
      c.rect(17, 20, 12, 8, P.steel[2]);
      c.hline(17, 20, 12, P.steel[4]);
      c.rect(19, 22, 8, 2, "#eee8da");
      c.rect(19, 24, 8, 2, "#d8d0c0");
      c.frame(16, 19, 14, 10, P.ink);
      hazardStripe(c, 2, 29, 12);
      c.frame(0, 0, W, H - 1, P.ink);
      break;
    }
    default:
      c.rect(0, 0, W, H, "#ff00ff");
  }
  shadowBottom(c);
  return c;
}

/** Conveyor facing east; 4 animation frames (chevrons scroll). Rotated at render time. */
export function conveyorFrame(frame: number): PixelCanvas {
  const c = new PixelCanvas(T, T);
  c.rect(0, 2, T, 12, P.steel[1]);
  c.hline(0, 2, T, P.steel[3]);
  c.hline(0, 13, T, P.steel[0]);
  c.rect(0, 4, T, 8, P.steel[0]);
  for (let x = 0; x < T; x++) if ((x + frame * 2) % 4 === 0) c.vline(x, 4, 8, "#24282c");
  // arrow chevron
  const ox = (frame * 2) % 8;
  for (const base of [ox, ox + 8]) {
    for (let i = 0; i < 3; i++) {
      c.set(base + i, 5 + i, P.hazard);
      c.set(base + i, 10 - i, P.hazard);
    }
  }
  c.hline(0, 1, T, P.ink);
  c.hline(0, 14, T, P.ink);
  return c;
}

// ───────────────────────────── trees (0.5) ─────────────────────────────

export const TREE_W = 32;
export const TREE_H = 40;
export const TREE_KINDS = 4;

/** Trees, bottom-centre anchored: 0 oak, 1 pine, 2 apple tree, 3 birch. */
export function treeSprite(kind: number): PixelCanvas {
  const c = new PixelCanvas(TREE_W, TREE_H);
  // soft ground shadow
  for (let y = 36; y < 40; y++) for (let x = 6; x < 26; x++) if (((x - 16) / 10) ** 2 + ((y - 38) / 2) ** 2 <= 1) c.set(x, y, "#000000", 60);
  const trunk = kind === 3 ? ["#e8e4dc", "#b9b2a6", "#3a3430"] : ["#7a4e2c", "#5a3820", "#3e2616"];
  c.rect(14, 24, 4, 14, trunk[0]);
  c.vline(17, 24, 14, trunk[1]);
  if (kind === 3) for (const y of [27, 31, 35]) c.hline(14, y, 2, trunk[2]);
  c.set(13, 37, trunk[1]);
  c.set(18, 37, trunk[1]);
  const blob = (cx: number, cy: number, r: number, cols: string[], seed: number) => {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const d = (x * x + y * y) / (r * r);
        if (d > 1 + (hash(x + cx, y + cy, seed) - 0.5) * 0.25) continue;
        // light from the top-left
        const l = (-x - y) / (r * 1.6) + (hash(x, y, seed + 7) - 0.5) * 0.5;
        c.set(cx + x, cy + y, l > 0.45 ? cols[3] : l > 0.05 ? cols[2] : l > -0.45 ? cols[1] : cols[0]);
      }
  };
  if (kind === 1) {
    // pine: stacked triangles
    const cols = ["#1d4a2e", "#2a6a3c", "#3a8a4c", "#5aaa62"];
    for (const [top, half, h] of [[2, 6, 10], [8, 9, 12], [15, 12, 13]]) {
      for (let y = 0; y < h; y++) {
        const w = Math.round((half * (y + 1)) / h);
        for (let x = -w; x <= w; x++) {
          const l = -x / (w + 1) + (hash(x, y + top, 3) - 0.5) * 0.4;
          c.set(16 + x, top + y, l > 0.4 ? cols[3] : l > 0 ? cols[2] : l > -0.5 ? cols[1] : cols[0]);
        }
      }
    }
  } else {
    const cols =
      kind === 3 ? ["#4a7a2a", "#6a9a34", "#8aba44", "#b4d86a"] : kind === 2 ? ["#2f6a2c", "#3f8a36", "#56a842", "#7cc65a"] : ["#2a5a26", "#3a7a30", "#4f963c", "#74b852"];
    blob(11, 16, 8, cols, kind * 11 + 1);
    blob(21, 15, 8, cols, kind * 11 + 2);
    blob(16, 10, 9, cols, kind * 11 + 3);
    blob(16, 19, 7, cols, kind * 11 + 4);
    if (kind === 2) for (const [x, y] of [[10, 14], [19, 9], [22, 18], [14, 20], [16, 6], [8, 19]]) {
      c.rect(x, y, 2, 2, "#e0322e");
      c.set(x, y, "#ff8a7a");
    }
  }
  c.outline(P.ink);
  return c;
}
