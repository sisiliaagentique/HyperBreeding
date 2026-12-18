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
      else if (n < 0.3) g = Ground.Dirt;
      else if (n < 0.42) g = Ground.DeadGrass;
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
      if (g === Ground.Grass || g === Ground.DeadGrass) decor[i] = h < 0.06 ? 1 + Math.floor(h * 1000) % 4 : 0;
      else if (g === Ground.Dirt || g === Ground.Gravel) decor[i] = h < 0.03 ? 5 + Math.floor(h * 1000) % 2 : 0;
    }
  }
  return { width, height, parcelSize, parcelsX, parcelsY, startParcel, ground, decor };
}

export const parcelKey = (px: number, py: number) => `${px},${py}`;

export function parcelOfTile(map: MapInfo, x: number, y: number): [number, number] {
  return [Math.floor(x / map.parcelSize), Math.floor(y / map.parcelSize)];
}
