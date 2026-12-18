/**
 * UI icons (16×16) for the HUD resource bars and the bottom dock.
 * Drawn as flat colour regions; `shadeIcon` adds the chunky look: lit top/left
 * edges, shaded bottom/right edges and a 1-px ink outline. Original art.
 */
import { PixelCanvas, darken, lighten } from "./pixel";

const INK = "#16130f";

export const UI_PALETTE: Record<string, string> = {
  Y: "#f5bb34", // gold
  O: "#d9791f", // orange / deep gold
  S: "#9aabbf", // steel
  K: "#46505e", // dark steel
  W: "#c27a3e", // wood
  D: "#7a4622", // dark wood
  R: "#e5484f", // red
  Q: "#b52d39", // deep red
  G: "#64c23e", // green
  F: "#2f7f26", // dark green
  B: "#3fb0e6", // blue
  L: "#cdebf6", // glass
  C: "#efe3c4", // cream
  w: "#fbf8f0", // white
  P: "#a066e6", // purple
};

/** id → rows (padded to 16 columns with '.') */
export const UI_ICONS: Record<string, string[]> = {
  coin: [
    "",
    ".....YYYYYY",
    "...YYYYYYYYYY",
    "..YYYYYYYYYYYY",
    "..YYYYYOOYYYYY",
    ".YYYYOOOOOOYYYY",
    ".YYYOOYOOYYYYYY",
    ".YYYOOYOOYYYYYY",
    ".YYYOOYOOYYYYYY",
    ".YYYOOYOOYYYYYY",
    ".YYYYOOOOOOYYYY",
    "..YYYYYOOYYYYY",
    "..YYYYYYYYYYYY",
    "...YYYYYYYYYY",
    ".....YYYYYY",
  ],
  crate: [
    "",
    "",
    ".DDDDDDDDDDDDDD",
    ".DWWWWWWWWWWDDD",
    ".DWWWWWWWWWDDWD",
    ".DWWWWWWWWDDWWD",
    ".DWWWWWWWDDWWWD",
    ".DWWWWWWDDWWWWD",
    ".DWWWWWDDWWWWWD",
    ".DWWWWDDWWWWWWD",
    ".DWWWDDWWWWWWWD",
    ".DWWDDWWWWWWWWD",
    ".DDDWWWWWWWWWWD",
    ".DDDDDDDDDDDDDD",
  ],
  book: [
    "",
    "",
    "..FFGGGGGGGGG",
    "..FFGGGGGGGGGC",
    "..FFGYYYYYYGGC",
    "..FFGYOOOOYGGC",
    "..FFGYYYYYYGGC",
    "..FFGGGGGGGGGC",
    "..FFGGGGPGGGGC",
    "..FFGGGPPPGGGC",
    "..FFGGGGPGGGGC",
    "..FFGGGGGGGGGC",
    "..FFCCCCCCCCCC",
    "...FFFFFFFFFFF",
  ],
  sun: [
    "",
    ".......OO",
    "..O....OO....O",
    "...O........O",
    ".....YYYYYY",
    "....YYYYYYYY",
    "....YYYYYYYY",
    ".OO.YYYYYYYY.OO",
    ".OO.YYYYYYYY.OO",
    "....YYYYYYYY",
    "....YYYYYYYY",
    ".....YYYYYY",
    "...O........O",
    "..O....OO....O",
    ".......OO",
  ],
  moon: [
    "",
    "",
    ".....CCCC",
    "...CCCCC.....w",
    "..CCCC",
    "..CCC",
    ".CCCC..........w",
    ".CCC",
    ".CCC",
    ".CCCC",
    "..CCCC",
    "..CCCCC.....C",
    "...CCCCCCCCCC",
    ".....CCCCCC",
  ],
  select: [
    "",
    "..w",
    "..ww",
    "..www",
    "..wwww",
    "..wwwww",
    "..wwwwww",
    "..wwwwwww",
    "..wwwwwwww",
    "..wwwwwwwww",
    "..wwwwwww",
    "..www.www",
    "..ww...www",
    "..w....www",
    "........ww",
  ],
  build: [
    "",
    "......KSS",
    "......KSSS",
    ".......KSSS",
    "........SSSS",
    "........WSSSS",
    ".......WW.SSS",
    "......WW",
    ".....WW",
    "....WW",
    "...WW",
    "..RR",
    ".RR",
    ".R",
  ],
  parcel: [
    "",
    "....KYYYYYYYY",
    "....KYYKKYYYYY",
    "....KYKKKKYYYYY",
    "....KYYKKYYYYY",
    "....KYYYYYYYY",
    "....K",
    "....K",
    "....K",
    "....K",
    "....K",
    "....K",
    "..GGKGGGGGGGG",
    ".GGGGGGGGGGGGGG",
  ],
  demolish: [
    "",
    "...........Y",
    "..........YOY",
    "...........YK",
    "..........K",
    ".........K",
    "...RRRRQQQQRRRR",
    "...RRRRQQQQRRRR",
    "...RRRRQQQQRRRR",
    "...KKKKKKKKKKKK",
    "...RRRRQQQQRRRR",
    "...RRRRQQQQRRRR",
    "...RRRRQQQQRRRR",
    "...RRRRQQQQRRRR",
  ],
  market: [
    "",
    "",
    ".RRwwRRwwRRwwRR",
    ".RRwwRRwwRRwwRR",
    ".RRwwRRwwRRwwRR",
    "..S..........S",
    "..S..........S",
    "..S..C...Y...S",
    "..S.CCC.YYY.BS",
    ".WWWWWWWWWWWWWW",
    ".WWWWWWWWWWWWWW",
    ".WDDDDDDDDDDDDW",
    ".WWWWWWWWWWWWWW",
    "..DD........DD",
  ],
  animals: [
    "",
    "......RR",
    ".....RRR",
    "......wwww",
    ".....wwKwwYY",
    ".....wwwwwYYY",
    "....wwwwwwR",
    "..wwwwwwwwR",
    ".wwwwwwwwwww",
    ".wwwwCCCwwww",
    ".wwwwwCCCwww",
    "..wwwwwwwww",
    "....wwwwww",
    ".....Y..Y",
    "....YY.YY",
  ],
  research: [
    "",
    ".....SSSSSS",
    ".......LL",
    ".......LL",
    "......LLLL",
    ".....LLLLLL",
    "....LLLLLLLL",
    "....GGGGGGGG",
    "...GGwGGGGGGG",
    "...GGGGGGwGGG",
    "..GGGGGGGGGGGG",
    "..GGGwGGGGGGGG",
    "..GGGGGGGGGGGG",
    "...GGGGGGGGGG",
  ],
  production: [
    "",
    "......SSSS",
    "..SS..SSSS..SS",
    "..SSSSSSSSSSSS",
    "...SSSSSSSSSS",
    ".SSSSSSSSSSSSSS",
    ".SSSSSS..SSSSSS",
    ".SSSSS....SSSSS",
    ".SSSSS....SSSSS",
    ".SSSSSS..SSSSSS",
    ".SSSSSSSSSSSSSS",
    "...SSSSSSSSSS",
    "..SSSSSSSSSSSS",
    "..SS..SSSS..SS",
    "......SSSS",
  ],
  rarity: [
    "",
    ".......PP",
    ".......PP",
    "......PPPP",
    "......PPPP",
    ".PPPPPPPPPPPPPP",
    "..PPPPPPPPPPPP",
    "...PPPPPPPPPP",
    "....PPPPPPPP",
    "....PPPPPPPP",
    "...PPPPPPPPPP",
    "...PPPP..PPPP",
    "..PPP......PPP",
    "..PP........PP",
  ],
  settings: [
    "",
    "",
    "....YY",
    "..KKYYKKKKKKKK",
    "....YY",
    "",
    "..........RR",
    "..KKKKKKKKRRKK",
    "..........RR",
    "",
    ".......BB",
    "..KKKKKBBKKKKK",
    ".......BB",
  ],
  collect: [
    "",
    "......DDDD",
    ".....DD..DD",
    "....DD.ww.DD",
    "....DCCwwCCD",
    "...DCCCwwCCCD",
    ".DDDDDDDDDDDDDD",
    "..WWWWWWWWWWWW",
    "..WDDWWDDWWDDW",
    "..WWWWWWWWWWWW",
    "...WDDWWDDWWW",
    "...WWWWWWWWWW",
    "....WWWWWWWW",
  ],
  save: [
    "",
    ".BBBBBBBBBBBBB",
    ".BBSSSSSSSSBBBB",
    ".BBSSSSSKSSBBBB",
    ".BBSSSSSKSSBBBB",
    ".BBSSSSSSSSBBBB",
    ".BBBBBBBBBBBBBB",
    ".BBwwwwwwwwwwBB",
    ".BBwKKKKKKKKwBB",
    ".BBwwwwwwwwwwBB",
    ".BBwKKKKKKKKwBB",
    ".BBwwwwwwwwwwBB",
    ".BBBBBBBBBBBBBB",
  ],
  dock: [
    "",
    "",
    "......RR",
    ".....wwww",
    ".....wKwwYY",
    "....wwwwwR",
    "..wwwwwwww",
    ".wwwwCCwwww",
    "..wwwwwwww",
    ".KKKKKKKKKKKKKK",
    ".WWWWWWWWWWWWWW",
    ".DDDDDDDDDDDDDD",
    "..S...S...S..S",
    "..S...S...S..S",
  ],
};

/** Flat regions → shaded, outlined 16×16 icon. */
export function shadeIcon(rows: string[]): PixelCanvas {
  const N = 16;
  const grid = Array.from({ length: N }, (_, y) => (rows[y] ?? "").padEnd(N, ".").slice(0, N));
  for (const [y, r] of rows.entries()) if (r.length > N) throw new Error(`ui icon row ${y} longer than ${N}`);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? "." : grid[y][x]);
  const c = new PixelCanvas(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const L = at(x, y);
      if (L === ".") {
        if (at(x - 1, y) !== "." || at(x + 1, y) !== "." || at(x, y - 1) !== "." || at(x, y + 1) !== ".") c.set(x, y, INK);
        continue;
      }
      const base = UI_PALETTE[L];
      if (!base) throw new Error(`No UI palette entry for '${L}'`);
      let col = base;
      if (at(x, y - 1) !== L) col = lighten(base, 0.38);
      else if (at(x - 1, y) !== L) col = lighten(base, 0.18);
      else if (at(x, y + 1) !== L) col = darken(base, 0.32);
      else if (at(x + 1, y) !== L) col = darken(base, 0.18);
      c.set(x, y, col);
    }
  return c;
}
