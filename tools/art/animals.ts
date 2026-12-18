/**
 * Animal sprites: one hand-authored 16×16 side-view template per visual family
 * (facing right), recoloured per variety from data/varieties `look`, with a
 * deterministic pattern pass. Frame B (idle) is a 1px "breathing" bob.
 *
 * Template chars: o outline · b body · s shade · l light · a accent · e eye ·
 *                 k keratin (beak/hooves) · h horn · x extra (pattern colour)
 */
import { PixelCanvas, darken, hash, lighten, mix } from "./pixel";

export const TEMPLATES: Record<string, string[]> = {
  bird_small: [
    "..........aa....",
    ".........oaao...",
    "........obbbbo..",
    "........obebbkk.",
    "..oo....obbbbo..",
    ".olbo...oabbo...",
    ".obllo.obbbbo...",
    ".obbbbobbbbbbo..",
    "..osbbbbbbbbbo..",
    "...osbbbbbbbo...",
    "....ossssso.....",
    ".....k..k.......",
    ".....kk.kk......",
  ],
  bovine: [
    "...........h..h.",
    "..........ahhha.",
    ".oooooooooobbbbo",
    "ollbbbbbbbbbbebo",
    "obbbbbbbbbbbbbbo",
    "obbbbbbbbbbbbaao",
    "obbbbbbbbbbbbaao",
    "osbbbbbbbbbbbbo.",
    ".osbbbbbbbbbbo..",
    ".ossssssssssso..",
    ".ok.ok....ok.ok.",
    ".ok.ok....ok.ok.",
    ".kk.kk....kk.kk.",
  ],
  porcine: [
    "...........oo...",
    "..........oaao..",
    "..oooooooobbbbo.",
    ".obllllbbbbbbebo",
    "aobbbbbbbbbbbbaa",
    ".obbbbbbbbbbbbaa",
    ".osbbbbbbbbbbbo.",
    "..osssssssssso..",
    "..ok.ok..ok.ok..",
    "..kk.kk..kk.kk..",
  ],
  ovine: [
    "..oooooooooo....",
    ".olblbllblblo...",
    "oblbbbbbbbbbbooo",
    "obbbbbbbbbbbaaao",
    "obbbbbbbbbbbaeao",
    "obbbbbbbbbbboaao",
    "osbbbbbbbbbbo.o.",
    ".osbsbsbsbsbo...",
    "..ossssssssso...",
    "..oa.oa..oa.oa..",
    "..oa.oa..oa.oa..",
    "..aa.aa..aa.aa..",
  ],
  bird_large: [
    "...........oo...",
    "..........oaeo..",
    "..........oaaokk",
    "...........oao..",
    "...........oao..",
    "...........oao..",
    "..xx......oao...",
    ".oxxoooooooao...",
    "oxbbbbbbbbbbo...",
    "obbblbbbbbbbo...",
    ".osbbbbbbbbso...",
    "..ossssssso.....",
    "......oa.oa.....",
    "......oa.oa.....",
    "......oa..oa....",
    ".....kak..kak...",
  ],
  rodent: [
    "...........oo...",
    "..oooooooooaoo..",
    ".obllbbbbbbbbbo.",
    "obbbbbbbbbbbebbo",
    "obbbbbbbbbbbbbao",
    "osbbbbbbbbbbbbo.",
    "osbbbbbbbbbbbso.",
    ".ossssssssssso..",
    "..ok.ok...ok.ok.",
    "..kk.kk...kk.kk.",
  ],
  bovine_large: [
    "........ooo.....",
    "......ooxxxoo...",
    "....ooxxxxxxxo..",
    "..oobbbxxxxxxxoh",
    ".obbbbbbxxxxxxoh",
    "obbbbbbbbxxxxxeo",
    "obbbbbbbbbxxxxxo",
    "osbbbbbbbbxxxxxo",
    "osbbbbbbbbxxxaxo",
    ".ossssssssoxxxo.",
    "..ok.ok..okxxo..",
    "..ok.ok..ok.....",
    "..kk.kk..kk.....",
  ],
  lagomorph: [
    ".........oo.oo..",
    ".........oaooao.",
    ".........oaooao.",
    ".........oaoao..",
    "..........obbbo.",
    "...ooooooobbebo.",
    "..obllbbbbbbbbao",
    ".obbbbbbbbbbbbo.",
    ".obbbbbbbbbbbo..",
    ".osbbbbbbbbbso..",
    "..ossssssssoo...",
    "...okk..okk.....",
  ],
  // side-view duck: flat bill, upright neck, tail tip
  duck: [
    "..........ooo...",
    ".........obbbo..",
    ".........obebkkk",
    ".........obbo...",
    "..........obo...",
    ".o.......obbo...",
    "oloo....obbbo...",
    "obllooooobbbbo..",
    ".obbbbbbbbbbbo..",
    ".osbbbbbbbbbbo..",
    "..ossbbbbbbso...",
    "...ossssssso....",
    ".....k...k......",
    "....kk..kk......",
  ],
  // goat: backward horns, beard (accent), short tail
  caprine: [
    "......hhh.......",
    ".....h...hoo....",
    "..........obboo.",
    "..........obbebo",
    "..o.......obbbbk",
    ".oaoooooooobbboa",
    ".obllbbbbbbbbo.a",
    ".obbbbbbbbbbbo..",
    ".obbbbbbbbbbbo..",
    ".osbbbbbbbbbso..",
    "..ossssssssso...",
    "..ok.ok..ok.ok..",
    "..ok.ok..ok.ok..",
    "..kk.kk..kk.kk..",
  ],
  // alpaca: long fluffy neck, small head with ears
  camelid: [
    "..........oo.oo.",
    "..........oaoao.",
    "..........obbbo.",
    "..........obebbk",
    "..........obbbo.",
    "..........olbo..",
    "..........obbo..",
    "..oooooooobbbo..",
    ".olbllbllbbbbo..",
    "obbbbbbbbbbbbo..",
    "obbbbbbbbbbbo...",
    "osbbbbbbbbbso...",
    ".ossssssssso....",
    "..oa.oa.oa.oa...",
    "..oa.oa.oa.oa...",
    "..kk.kk.kk.kk...",
  ],
  // lumen grub: segmented larva with glowing accent rings
  larva: [
    "...........ooo..",
    "..oooooooooblbo.",
    ".oblblblbllbbbeo",
    "obbabbabbabbbbbo",
    "obbabbabbabbbbko",
    "osbasbasbasbbbo.",
    ".ossssssssssso..",
    "..k.k.k.k.k.....",
  ],
  // ── 0.4 families ──
  // turkey: fanned tail on the left, bare red head (accent)
  turkey: [
    ".olo............",
    "olblo......oo...",
    "oblbo.....oaeo..",
    "obllbo....oaaokk",
    "oblbbo....oaao..",
    ".obbbbooooooao..",
    ".olbbbbbbbbbbo..",
    "..obbbbbbbbbbbo.",
    "..osbbbbbbbbbbo.",
    "...osbbbbbbbbso.",
    "....osssssssso..",
    ".......k..k.....",
    "......kk.kk.....",
  ],
  // goose: long upright neck, heavy body, orange bill
  goose: [
    "..........ooo...",
    ".........obbbo..",
    ".........obebkk.",
    ".........obbokkk",
    ".........obbo...",
    "........obbo....",
    "........obbo....",
    ".oo....obbbo....",
    "olboooobbbbbo...",
    "obllbbbbbbbbbo..",
    ".obbbbbbbbbbbo..",
    ".osbbbbbbbbbbo..",
    "..osssbbbbbsso..",
    "...ossssssso....",
    ".....k...k......",
    "....kk..kk......",
  ],
  // quail: tiny round bird
  quail: [
    "........ooo.....",
    ".......obbbo....",
    "......obbebok...",
    "..oooobbbbbo....",
    ".olbblbbbbbo....",
    "oblbbbbbbbbo....",
    "obbbbbbbbbbo....",
    ".osbbbbbbbo.....",
    "..ossssssso.....",
    "....k..k........",
    "...kk.kk........",
  ],
  // guineafowl: round dark body, bony casque, blue face (accent)
  guinea: [
    ".........h......",
    "........ohho....",
    "........oaeok...",
    "........oaao....",
    "...ooooooaao....",
    "..obbbbbbbbo....",
    ".obbbbbbbbbbo...",
    "obbbbbbbbbbbo...",
    "osbbbbbbbbbbo...",
    ".osbbbbbbbbso...",
    "..ossssssso.....",
    "....k...k.......",
    "...kk..kk.......",
  ],
  // donkey: long ears, pale muzzle, dark cross (accent) on the shoulders
  donkey: [
    "..........o.o...",
    "..........obob..",
    "..........obob..",
    "..........obbo..",
    "..........obbbo.",
    "..........obebbo",
    "..........obbbll",
    ".oooooooooabbbo.",
    "obbbbbbbbbabbo..",
    "obllbbbbbbabbo..",
    "obbbbbbbbbbbbo..",
    "osbbbbbbbbbbso..",
    ".ossssssssssso..",
    ".ok.ok....ok.ok.",
    ".ok.ok....ok.ok.",
    ".kk.kk....kk.kk.",
  ],
  // horse: tall, mane and tail in accent
  equine: [
    "...........oo...",
    "..........obbo..",
    ".........oabbbo.",
    ".........oabebbo",
    "........oaabbbbo",
    "........oabbo.o.",
    "..oooooooabbo...",
    ".obbbbbbbbbbo...",
    "aobllbbbbbbbo...",
    "aobbbbbbbbbbo...",
    "aosbbbbbbbbso...",
    "a.ossssssssso...",
    "..ok.ok..ok.ok..",
    "..ok.ok..ok.ok..",
    "..ok.ok..ok.ok..",
    "..kk.kk..kk.kk..",
  ],
  // water buffalo: swept-back crescent horns, low head
  buffalo: [
    ".........hhhh...",
    "........h....h..",
    "..........oooo..",
    ".oooooooooobbbo.",
    "obllbbbbbbbbbebo",
    "obbbbbbbbbbbbbbo",
    "obbbbbbbbbbbbaao",
    "osbbbbbbbbbbbaao",
    ".osbbbbbbbbbbbo.",
    ".ossssssssssso..",
    ".ok.ok....ok.ok.",
    ".ok.ok....ok.ok.",
    ".kk.kk....kk.kk.",
  ],
  // yak: hump, horns, long skirt of hair
  yak: [
    "............h.h.",
    "...ooo.....ohhh.",
    "..obbbooooobbbbo",
    ".obllbbbbbbbbebo",
    "obbbbbbbbbbbbbbo",
    "obbbbbbbbbbbbbao",
    "obbbbbbbbbbbbbao",
    "osbbbbbbbbbbbbo.",
    "osbsbsbsbsbsbso.",
    ".sbsbsbsbsbsbs..",
    ".ok.ok....ok.ok.",
    ".kk.kk....kk.kk.",
  ],
  // peafowl: crest, long train (extra) with ocelli (accent)
  peafowl: [
    "..........a.a.a.",
    "...........aaa..",
    "..........obbo..",
    "..........obebk.",
    "..........obbo..",
    "..........obo...",
    ".........obbo...",
    "...oooo..obbbo..",
    "..oxxxxooobbbbo.",
    ".oxaxxaxxbbbbbo.",
    "oxxxxxxxxbbbbo..",
    "oxaxxaxxxsbbo...",
    ".oxxxxxxxssso...",
    "..ooooooooo.....",
    "........k.k.....",
    ".......kk.kk....",
  ],
  // reindeer: branching antlers, pale neck mane (accent)
  cervid: [
    "........h..h.h..",
    ".........hhhh...",
    "..........hh....",
    "..........obbo..",
    "..........obebo.",
    "..........obbbkk",
    "..........oabo..",
    ".ooooooooobabo..",
    "obllbbbbbbbbbo..",
    "obbbbbbbbbbbbo..",
    "osbbbbbbbbbbso..",
    ".ossssssssssso..",
    ".ok.ok....ok.ok.",
    ".ok.ok....ok.ok.",
    ".kk.kk....kk.kk.",
  ],
  // volt tortoise: domed shell with glowing seams (accent), skin in extra
  tortoise: [
    "....oooooo......",
    "...olblbblo.....",
    "..oblabbalbo....",
    ".obbabbbbabbo...",
    ".oaaabbbbaaaooo.",
    "obbbabbbbabbboxo",
    "obbbabbbbabbbxeo",
    "oaaaaaaaaaaaaxxo",
    ".oxxo....oxxooo.",
    ".okko....okko...",
  ],
  // land jelly: floating bell, dangling tentacles (accent)
  jelly: [
    "....oooooo......",
    "...olllbbbo.....",
    "..olbbbbbbbo....",
    "..obbebbebbo....",
    "..obbbbbbbbo....",
    "..osbbbbbbso....",
    "...oaoaoaoo.....",
    "...a.a.a.a......",
    "....a.a.a.a.....",
    "...a.a.a.a......",
    "................",
  ],
  // ember salamander: long low body, tail on the left
  salamander: [
    "..........ooo...",
    "oo.......obbbo..",
    "obo.ooooobbbebo.",
    ".obobbbbbbbbbbbo",
    "..obllbbbbbbbbo.",
    "...osbbbbbbbbso.",
    "...ok.osssso.ok.",
    "..kk.........kk.",
  ],
  pigeon: [
    "..........ooo...",
    ".........obbbo..",
    ".........obebokk",
    "..oo.....oaabo..",
    ".olbo...oaaabo..",
    ".obllo.obbbbbo..",
    ".obbbbobbbbbbo..",
    "..osbbbbbbbbbo..",
    "...osbbbbbbbo...",
    "....osssssso....",
    ".....k..k.......",
    ".....kk.kk......",
  ],
  pheasant: [
    "...........oo...",
    "..........oaao..",
    "..........oaeokk",
    "..........oaao..",
    "..........oxxo..",
    "ooo......obbbo..",
    ".oaoo...obbbbo..",
    "..oaaooobbbbbo..",
    "...ooabbbbbbbo..",
    ".....osbbbbbbo..",
    "......osssssso..",
    ".........k.k....",
    "........kk.kk...",
  ],
  snail: [
    "....oooooo......",
    "...oxxxxxxo.....",
    "..oxxaaaaxxo....",
    "..oxaxxxxaxo....",
    "..oxaxaaxaxo.o.o",
    "..oxxaxxaxxo.kok",
    "...oxxaaxxo.obo.",
    ".oooooooooooebo.",
    "obllbbbbbbbbbbo.",
    ".osssssssssssso.",
  ],
  bee: [
    "....oo..oo......",
    "...olloolllo....",
    "...ollloollo....",
    "....ooooooo.....",
    "..okbkbkbkbo.k..",
    ".obkbkbkbkbboo..",
    "obbkbkbkbkbbeo..",
    "obbkbkbkbkbbbo..",
    ".osksksksksso...",
    "..oooooooooo....",
    "...k.k..k.k.....",
  ],
  cricket: [
    "...........k....",
    "............k...",
    "....oooooooook..",
    "..oolllllllobo..",
    ".obbbbbbbbbbbeo.",
    "obbsbbbbbbbbbbo.",
    ".ossoooooossso..",
    "..okko...okko...",
    ".ok..ko.ok..k...",
    "ok....kok.......",
  ],
  camel: [
    "..........oo....",
    ".........obbo...",
    ".........obebo..",
    ".........obbbkk.",
    "....ooo..obbo...",
    "...obbbo.obbo...",
    "..obllbbooobbo..",
    ".obbbbbbbbbbbo..",
    "obbbbbbbbbbbbo..",
    "osbbbbbbbbbbso..",
    ".ossssssssssso..",
    "..oa.oa..oa.oa..",
    "..oa.oa..oa.oa..",
    "..oa.oa..oa.oa..",
    "..kk.kk..kk.kk..",
  ],
  zebu: [
    "...........h..h.",
    "..........ahhha.",
    "...ooo....obbbo.",
    "..obllooooobebbo",
    ".obbbbbbbbbbbbbo",
    "obbbbbbbbbbbbaao",
    "obbbbbbbbbbbbaao",
    "osbbbbbbbbbbbbo.",
    ".osbbbbbbbbbbo..",
    ".ossssssssssso..",
    ".ok.ok....ok.ok.",
    ".ok.ok....ok.ok.",
    ".kk.kk....kk.kk.",
  ],
  croc: [
    "..........ooo...",
    "o.oooooooobbeoo.",
    "oboxbxbxbbbbbbbo",
    ".oblblblbbbbbbbo",
    "..osbbbbbbbbssso",
    "...osssssssooo..",
    "...ok.ok..ok.ok.",
    "..kk.kk..kk.kk..",
  ],
  shroom: [
    "....oooooooo....",
    "..ooaabbbbaaoo..",
    ".obbaabbbbbaabo.",
    "obbbbbbaabbbbbbo",
    "oxxbbbbaabbbbxxo",
    ".osssssssssssso.",
    "....olllllllo...",
    "....olelllelo...",
    "....olllllllo...",
    "....osllllllo...",
    "...ok.osso.ko...",
    "..kk........kk..",
  ],
};

const KERATIN: Record<string, string> = {
  bird_small: "#d9a032",
  bovine: "#2b2420",
  porcine: "#5a3a2e",
  ovine: "#2b2420",
  bird_large: "#b88a64",
  rodent: "#3b2a1e",
  bovine_large: "#1c140e",
  lagomorph: "#3a3440",
  duck: "#e8902e",
  caprine: "#2b2420",
  camelid: "#2b2420",
  larva: "#3a2a1e",
  turkey: "#b88a64",
  goose: "#e8902e",
  quail: "#c89a6a",
  guinea: "#8a7058",
  donkey: "#2b2420",
  equine: "#2b2420",
  buffalo: "#1c140e",
  yak: "#1c140e",
  peafowl: "#8a8a8a",
  cervid: "#3a2e24",
  tortoise: "#3a3024",
  jelly: "#ffffff",
  salamander: "#2a2220",
  pigeon: "#c86a8a",
  pheasant: "#b88a64",
  snail: "#5a4a3a",
  bee: "#2a2018",
  cricket: "#3a2a1a",
  camel: "#2b2420",
  zebu: "#2b2420",
  croc: "#2a2a1a",
  shroom: "#6a5040",
};

export interface Look {
  body: string;
  shade: string;
  light: string;
  accent: string;
  pattern: string;
  extra?: string;
  glow?: string;
}

const FRAME = 16;

function bottomAlign(rows: string[]): string[] {
  for (const r of rows) if (r.length > FRAME) throw new Error(`template row longer than ${FRAME}: ${r}`);
  const padded = rows.map((r) => r.padEnd(FRAME, "."));
  while (padded.length < FRAME) padded.unshift(".".repeat(FRAME));
  return padded.slice(-FRAME);
}

/** Frame B: everything above the legs moves down one pixel (idle breathing / pecking). */
function bob(rows: string[], legRows: number): string[] {
  const top = rows.slice(0, FRAME - legRows);
  const legs = rows.slice(FRAME - legRows);
  const shifted = [".".repeat(FRAME), ...top.slice(0, top.length - 1)];
  // keep the last body row so the body "squashes" onto the legs
  shifted[shifted.length - 1] = mergeRow(shifted[shifted.length - 1], top[top.length - 1]);
  return [...shifted, ...legs];
}

function mergeRow(a: string, b: string): string {
  let out = "";
  for (let i = 0; i < FRAME; i++) out += b[i] !== "." ? b[i] : a[i];
  return out;
}

const LEG_ROWS: Record<string, number> = {
  bird_small: 2,
  bovine: 3,
  porcine: 2,
  ovine: 3,
  bird_large: 4,
  rodent: 2,
  bovine_large: 3,
  lagomorph: 1,
  duck: 2,
  caprine: 3,
  camelid: 3,
  larva: 1,
  turkey: 2,
  goose: 2,
  quail: 2,
  guinea: 2,
  donkey: 3,
  equine: 4,
  buffalo: 3,
  yak: 2,
  peafowl: 2,
  cervid: 3,
  tortoise: 2,
  jelly: 5,
  salamander: 2,
  pigeon: 2,
  pheasant: 2,
  snail: 1,
  bee: 1,
  cricket: 3,
  camel: 4,
  zebu: 3,
  croc: 2,
  shroom: 2,
};

export function renderAnimalFrame(family: string, look: Look, frame: 0 | 1, seed: number): PixelCanvas {
  const tpl = TEMPLATES[family];
  if (!tpl) throw new Error(`No template for ${family}`);
  let rows = bottomAlign(tpl);
  if (frame === 1) rows = bob(rows, LEG_ROWS[family] ?? 2);
  const c = new PixelCanvas(FRAME, FRAME);
  const outline = darken(look.shade, 0.6);
  const extra = look.extra ?? look.shade;
  const k = look.pattern === "points" || look.pattern === "woolface" ? extra : KERATIN[family];
  for (let y = 0; y < FRAME; y++) {
    for (let x = 0; x < FRAME; x++) {
      const ch = rows[y][x];
      if (ch === ".") continue;
      let col: string;
      switch (ch) {
        case "o": col = outline; break;
        case "b": col = look.body; break;
        case "s": col = look.shade; break;
        case "l": col = look.light; break;
        case "a": col = look.accent; break;
        case "e": col = "#120f0d"; break;
        case "k": col = k; break;
        case "h": col = "#d9cfb5"; break;
        case "x": col = extra; break;
        default: throw new Error(`bad char ${ch}`);
      }
      if (ch === "b" || ch === "l") col = applyPattern(look, x, y, col, seed, family);
      c.set(x, y, col);
    }
  }
  if (look.pattern === "spectral") {
    for (let i = 3; i < c.data.length; i += 4) if (c.data[i] > 0) c.data[i] = 190;
  }
  if (look.glow) {
    // 1px soft halo around the silhouette (semi-transparent), pulses between frames
    const halo = new PixelCanvas(FRAME, FRAME);
    for (let y = 0; y < FRAME; y++)
      for (let x = 0; x < FRAME; x++) {
        if (c.alpha(x, y) > 0) continue;
        const near = c.alpha(x + 1, y) || c.alpha(x - 1, y) || c.alpha(x, y + 1) || c.alpha(x, y - 1);
        if (near) halo.set(x, y, look.glow, frame === 0 ? 110 : 160);
      }
    c.blit(halo, 0, 0);
  }
  return c;
}

function applyPattern(look: Look, x: number, y: number, col: string, seed: number, family: string): string {
  const h = hash(x, y, seed);
  const extra = look.extra ?? look.shade;
  switch (look.pattern) {
    case "spots":
      return h < 0.2 ? extra : col;
    case "speckle":
      return h < 0.28 ? extra : col;
    case "patch":
      return ((x >> 2) + (y >> 1) + (seed % 3)) % 3 === 0 ? extra : col;
    case "woolpatch":
      return ((x >> 2) + (y >> 1)) % 3 === 0 ? extra : h < 0.25 ? look.light : col;
    case "wool":
    case "woolface":
    case "fluffy":
      return h < 0.3 ? look.light : h > 0.86 ? look.shade : col;
    case "curly":
      return (x + y) % 3 === 0 ? look.light : (x + y * 2) % 5 === 0 ? look.shade : col;
    case "shaggy":
      return y % 2 === 0 && h < 0.5 ? look.light : h > 0.8 ? look.shade : col;
    case "stars":
      return h < 0.12 ? "#ffffff" : h < 0.2 ? look.light : col;
    case "prism": {
      const hues = ["#ff7a9a", "#ffc46b", "#f4f07a", "#7dffb0", "#7ac8ff", "#b08aff"];
      return hues[(x + y) % hues.length];
    }
    case "aurora":
      return Math.abs(Math.sin(x * 0.7) * 2 + 6 - y) < 1.1 ? look.accent : col;
    case "crescent": {
      const cx = family === "rodent" ? 6 : 7;
      const cy = 9;
      const d1 = (x - cx) ** 2 + (y - cy) ** 2;
      const d2 = (x - cx - 1) ** 2 + (y - cy + 1) ** 2;
      return d1 <= 4 && d2 > 3 ? look.accent : col;
    }
    case "glow":
      return h < 0.1 ? lighten(look.glow ?? look.light, 0.2) : col;
    case "spectral":
      return h < 0.2 ? "#ffffff" : mix(col, look.accent, 0.15);
    default:
      return col;
  }
}
