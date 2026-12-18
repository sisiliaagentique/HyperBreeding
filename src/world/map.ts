/**
 * Deterministic world generation. Ground is derived from the seed (never
 * saved); only player-made state (parcels, buildings) lives in the save.
 */
import { hash2 } from "../core/rng";

export enum Ground {
  Grass = 0,
  Dirt = 1,
  Mud = 2,
  Concrete = 3,
  Gravel = 4,
  Water = 5,
  Path = 6,
  DeadGrass = 7,
}

export const GROUND_BUILDABLE: Record<Ground, boolean> = {
  [Ground.Grass]: true,
  [Ground.Dirt]: true,
  [Ground.Mud]: true,
  [Ground.Concrete]: true,
  [Ground.Gravel]: true,
  [Ground.Water]: false,
  [Ground.Path]: true,
  [Ground.DeadGrass]: true,
};

export interface MapInfo {
  width: number;
  height: number;
  parcelSize: number;
  parcelsX: number;
  parcelsY: number;
  startParcel: [number, number];
  ground: Uint8Array;
  /** decoration index per tile (0 = none), purely visual */
  decor: Uint8Array;
  /** trees, purely visual (hidden under buildings), sorted top to bottom */
  trees: { x: number; y: number; kind: number }[];
}

function smoothNoise(x: number, y: number, seed: number, scale: number): number {
  const fx = x / scale;
  const fy = y / scale;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export function generateMap(seed: number, parcelsX: number, parcelsY: number, parcelSize: number, startParcel: [number, number]): MapInfo {
  const width = parcelsX * parcelSize;
  const height = parcelsY * parcelSize;
  const ground = new Uint8Array(width * height);
  const decor = new Uint8Array(width * height);
  const trees: { x: number; y: number; kind: number }[] = [];
  const [spx, spy] = startParcel;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const n = smoothNoise(x, y, seed, 9) * 0.7 + smoothNoise(x, y, seed ^ 0x5bd1e995, 4) * 0.3;
      const wet = smoothNoise(x, y, seed ^ 0x2545f491, 14);
      const px = Math.floor(x / parcelSize);
      const py = Math.floor(y / parcelSize);
      const inStart = px === spx && py === spy;
      let g: Ground;
      if (!inStart && wet > 0.78) g = Ground.Water;
      else if (!inStart && wet > 0.72) g = Ground.Mud;
      else if (n < 0.2) g = Ground.Dirt;
      else if (n < 0.34) g = Ground.DeadGrass;
      else if (n > 0.8) g = Ground.Gravel;
      else g = Ground.Grass;
      // service roads along parcel borders
      const lx = x % parcelSize;
      const ly = y % parcelSize;
      if ((lx === 0 || ly === 0) && g !== Ground.Water) g = Ground.Path;
      // concrete yard in the middle of the starting parcel
      if (inStart && lx >= 3 && lx <= 12 && ly >= 3 && ly <= 12) g = Ground.Concrete;
      ground[i] = g;
      const h = hash2(x, y, seed ^ 0x1234567);
      // decor kinds: 1 tuft, 2 red/yellow flowers, 3 can, 4 stone, 5 scrap, 6 tyre, 7 pink flowers, 8 bush, 9 mushrooms, 10 lily
      const GRASS_DECOR = [1, 1, 2, 2, 7, 7, 8, 4, 9, 1, 2, 7];
      if (g === Ground.Grass || g === Ground.DeadGrass) decor[i] = h < 0.11 ? GRASS_DECOR[Math.floor(h * 10007) % GRASS_DECOR.length] : 0;
      else if (g === Ground.Dirt || g === Ground.Gravel) decor[i] = h < 0.03 ? [5, 6, 4, 3][Math.floor(h * 1000) % 4] : 0;
      else if (g === Ground.Water) decor[i] = h < 0.07 ? 10 : 0;
      // trees: groves from low-frequency noise, never on tracks or the start yard
      const grove = smoothNoise(x, y, seed ^ 0x7f4a7c15, 7);
      const th = hash2(x, y, seed ^ 0x3c6ef372);
      const yard = inStart && lx >= 2 && lx <= 13 && ly >= 2 && ly <= 13;
      if ((g === Ground.Grass || g === Ground.DeadGrass) && !yard && lx > 0 && ly > 0 && (grove > 0.62 ? th < 0.22 : th < 0.012)) {
        trees.push({ x, y, kind: Math.floor(hash2(x, y, seed ^ 0x2b) * 4) });
        decor[i] = 0;
      }
    }
  }
  return { width, height, parcelSize, parcelsX, parcelsY, startParcel, ground, decor, trees };
}

export const parcelKey = (px: number, py: number) => `${px},${py}`;

export function parcelOfTile(map: MapInfo, x: number, y: number): [number, number] {
  return [Math.floor(x / map.parcelSize), Math.floor(y / map.parcelSize)];
}
