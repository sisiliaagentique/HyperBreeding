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
    case 0: // grass (sickly)
      fill([P.grass[2], P.grass[3], P.grass[1], P.grass[4]], [0.45, 0.15, 0.05]);
      for (let i = 0; i < 5; i++) {
        const x = Math.floor(hash(i, 1, s) * 15);
        const y = Math.floor(hash(i, 2, s) * 14) + 1;
        c.set(x, y, P.grass[4]);
        c.set(x, y - 1, P.grass[3]);
      }
      break;
    case 1: // dirt
      fill([P.soil[2], P.soil[1], P.soil[3], P.soil[0]], [0.4, 0.12, 0.04]);
      break;
    case 2: // mud
      fill([P.mud[1], P.mud[0], P.mud[2]], [0.35, 0.1]);
      for (let i = 0; i < 2; i++) {
        const x = Math.floor(hash(i, 7, s) * 12) + 2;
        const y = Math.floor(hash(i, 8, s) * 12) + 2;
        c.rect(x, y, 3, 1, P.water[1]);
        c.set(x + 1, y, P.water[2]);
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
    case 5: // murky water
      fill([P.water[1], P.water[0], P.water[2]], [0.3, 0.08]);
      for (let i = 0; i < 2; i++) {
        const x = Math.floor(hash(i, variant + 3, s) * 11) + 2;
        const y = Math.floor(hash(i, variant + 9, s) * 13) + 1;
        c.hline(x, y, 3, P.water[3]);
      }
      break;
    case 6: // service path (packed gravel with tyre ruts)
      fill([P.soil[3], P.soil[2], P.concrete[2]], [0.35, 0.1]);
      c.hline(0, 4, T, P.soil[1]);
      c.hline(0, 11, T, P.soil[1]);
      break;
    case 7: // dead grass
      fill([P.dead[1], P.dead[0], P.dead[2], P.grass[2]], [0.4, 0.15, 0.06]);
      break;
  }
  return c;
}

/** Decorations: 1 weeds, 2 dry tuft, 3 rusty can, 4 stone, 5 scrap, 6 tyre */
export function decorTile(kind: number): PixelCanvas {
  const c = new PixelCanvas(T, T);
  switch (kind) {
    case 1:
      for (const [x, h] of [[5, 4], [7, 6], [9, 5], [11, 3]]) c.vline(x, 14 - h, h, P.grass[4]);
      c.set(7, 7, P.hazard);
      break;
    case 2:
      for (const [x, h] of [[4, 3], [6, 5], [8, 4], [10, 5], [12, 2]]) c.vline(x, 14 - h, h, P.dead[2]);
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
