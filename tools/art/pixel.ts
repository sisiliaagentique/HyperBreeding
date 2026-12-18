/** Minimal RGBA pixel canvas used by the sprite generators (no anti-aliasing, ever). */
import { PNG } from "pngjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type RGBA = [number, number, number, number];

export function hex(c: string, a = 255): RGBA {
  const h = c.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a];
}

export function mix(a: string, b: string, t: number): string {
  const A = hex(a);
  const B = hex(b);
  const c = A.slice(0, 3).map((v, i) => Math.round(v + (B[i] - v) * t));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

export const darken = (c: string, t: number) => mix(c, "#000000", t);
export const lighten = (c: string, t: number) => mix(c, "#ffffff", t);

export function hash(x: number, y: number, s = 0): number {
  let h = (Math.imul(x + 1, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(s + 13, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class PixelCanvas {
  readonly data: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint8Array(w * h * 4);
  }
  set(x: number, y: number, c: string | RGBA, alpha?: number) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b, a] = typeof c === "string" ? hex(c, alpha ?? 255) : c;
    const i = (y * this.w + x) * 4;
    if (a >= 255 || this.data[i + 3] === 0) {
      this.data.set([r, g, b, a], i);
    } else {
      const t = a / 255;
      this.data[i] = Math.round(this.data[i] * (1 - t) + r * t);
      this.data[i + 1] = Math.round(this.data[i + 1] * (1 - t) + g * t);
      this.data[i + 2] = Math.round(this.data[i + 2] * (1 - t) + b * t);
      this.data[i + 3] = Math.max(this.data[i + 3], a);
    }
  }
  get(x: number, y: number): RGBA | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    const i = (y * this.w + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }
  alpha(x: number, y: number) {
    return this.get(x, y)?.[3] ?? 0;
  }
  rect(x: number, y: number, w: number, h: number, c: string, alpha?: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, alpha);
  }
  frame(x: number, y: number, w: number, h: number, c: string) {
    for (let i = 0; i < w; i++) {
      this.set(x + i, y, c);
      this.set(x + i, y + h - 1, c);
    }
    for (let j = 0; j < h; j++) {
      this.set(x, y + j, c);
      this.set(x + w - 1, y + j, c);
    }
  }
  hline(x: number, y: number, w: number, c: string) {
    this.rect(x, y, w, 1, c);
  }
  vline(x: number, y: number, h: number, c: string) {
    this.rect(x, y, 1, h, c);
  }
  /** Fills a rect with per-pixel jitter between two colours (grime / texture). */
  noise(x: number, y: number, w: number, h: number, a: string, b: string, density: number, seed: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, hash(x + i, y + j, seed) < density ? b : a);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: string) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + 0.3) + (y * y) / (ry * ry + 0.3) <= 1) this.set(cx + x, cy + y, c);
  }
  blit(src: PixelCanvas, dx: number, dy: number, flipX = false) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const p = src.get(flipX ? src.w - 1 - x : x, y)!;
        if (p[3] > 0) this.set(dx + x, dy + y, p);
      }
  }
  /** Adds a 1px outline (in colour c) around all opaque pixels. */
  outline(c: string) {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.alpha(x, y) > 0) continue;
        if (this.alpha(x + 1, y) > 200 || this.alpha(x - 1, y) > 200 || this.alpha(x, y + 1) > 200 || this.alpha(x, y - 1) > 200) add.push([x, y]);
      }
    for (const [x, y] of add) this.set(x, y, c);
  }
  save(path: string) {
    mkdirSync(dirname(path), { recursive: true });
    const png = new PNG({ width: this.w, height: this.h });
    png.data = Buffer.from(this.data);
    writeFileSync(path, PNG.sync.write(png));
  }
  /** Upscaled copy for previews. */
  scaled(k: number): PixelCanvas {
    const out = new PixelCanvas(this.w * k, this.h * k);
    for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
      const p = this.get(Math.floor(x / k), Math.floor(y / k))!;
      if (p[3]) out.set(x, y, p);
    }
    return out;
  }
}

/** Draws a char-matrix sprite. palette maps chars → colours; '.' is transparent. */
export function drawMatrix(c: PixelCanvas, rows: string[], palette: Record<string, string>, dx = 0, dy = 0) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || ch === " ") continue;
      const col = palette[ch];
      if (!col) throw new Error(`No palette entry for '${ch}'`);
      c.set(dx + x, dy + y, col);
    }
  });
}
