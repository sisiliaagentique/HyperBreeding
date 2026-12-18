/**
 * Builds every sprite sheet into public/assets from code + data.
 *   npm run sprites
 * Deterministic: same input → byte-identical PNGs.
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PixelCanvas, drawMatrix } from "./pixel";
import { renderAnimalFrame } from "./animals";
import { DECOR_KINDS, TREE_H, TREE_KINDS, TREE_W, buildingSprite, conveyorFrame, decorTile, groundTile, treeSprite, T } from "./world";
import { UI_ICONS, shadeIcon } from "./ui-icons";
import varieties from "../../data/varieties/varieties.json";
import species from "../../data/species/species.json";
import buildings from "../../data/buildings/buildings.json";
import items from "../../data/items/items.json";

const ROOT = join(import.meta.dirname, "..", "..");
const OUT = join(ROOT, "public", "assets");

async function main() {
  const fam: Record<string, string> = Object.fromEntries(species.species.map((s) => [s.id, s.visualFamily]));

  // ── animals: one row per variety, 2 idle frames ──
  const V = varieties.varieties;
  const animals = new PixelCanvas(T * 2, T * V.length);
  const rows: Record<string, number> = {};
  V.forEach((v, i) => {
    rows[v.id] = i;
    for (const f of [0, 1] as const) animals.blit(renderAnimalFrame(fam[v.speciesId], v.look, f, i + 1), f * T, i * T);
  });
  animals.save(join(OUT, "sprites", "animals.png"));

  // ── ground: 8 types × 4 variants ──
  const ground = new PixelCanvas(T * 4, T * 8);
  for (let type = 0; type < 8; type++) for (let v = 0; v < 4; v++) ground.blit(groundTile(type, v), v * T, type * T);
  ground.save(join(OUT, "tiles", "ground.png"));

  const decor = new PixelCanvas(T * (DECOR_KINDS + 1), T);
  for (let k = 1; k <= DECOR_KINDS; k++) decor.blit(decorTile(k), k * T, 0);
  decor.save(join(OUT, "tiles", "decor.png"));
  const trees = new PixelCanvas(TREE_W * TREE_KINDS, TREE_H);
  for (let k = 0; k < TREE_KINDS; k++) trees.blit(treeSprite(k), k * TREE_W, 0);
  trees.save(join(OUT, "tiles", "trees.png"));
  trees.scaled(4).save(join(ROOT, "tools", "art", "preview", "trees.png"));

  // ── buildings ──
  const bmeta: Record<string, { w: number; h: number }> = {};
  for (const b of buildings.buildings) {
    if (b.kind === "conveyor") continue;
    buildingSprite(b.id, b.w, b.h).save(join(OUT, "sprites", "buildings", `${b.id}.png`));
    bmeta[b.id] = { w: b.w, h: b.h };
  }
  const conv = new PixelCanvas(T * 4, T);
  for (let f = 0; f < 4; f++) conv.blit(conveyorFrame(f), f * T, 0);
  conv.save(join(OUT, "sprites", "conveyor.png"));

  // ── item icons (Codex batch if present, reviewed; else built-in fallback) ──
  const iconFile = join(ROOT, "tools", "art", "codex", "items.ts");
  let icons: Record<string, { palette: Record<string, string>; rows: string[] }> = {};
  if (existsSync(iconFile)) icons = (await import(iconFile)).ITEM_ICONS;
  const iconFile2 = join(ROOT, "tools", "art", "codex", "items2.ts");
  if (existsSync(iconFile2)) icons = { ...icons, ...(await import(iconFile2)).ITEM_ICONS_2 };
  const codexCount = Object.keys(icons).length;
  const handIcons = (await import(join(ROOT, "tools", "art", "items3.ts"))).ITEM_ICONS_3;
  const handIcons4 = (await import(join(ROOT, "tools", "art", "items4.ts"))).ITEM_ICONS_4;
  const handIcons5 = (await import(join(ROOT, "tools", "art", "items5.ts"))).ITEM_ICONS_5;
  icons = { ...icons, ...handIcons, ...handIcons4, ...handIcons5 };
  const itemList = items.items.map((i) => i.id);
  const sheet = new PixelCanvas(T * itemList.length, T);
  const iconIndex: Record<string, number> = {};
  itemList.forEach((id, i) => {
    iconIndex[id] = i;
    const c = new PixelCanvas(T, T);
    const icon = icons[id];
    if (icon) drawMatrix(c, icon.rows, icon.palette);
    else fallbackIcon(c, i);
    sheet.blit(c, i * T, 0);
  });
  sheet.save(join(OUT, "ui", "items.png"));
  sheet.scaled(4).save(join(ROOT, "tools", "art", "preview", "items.png"));

  // ── UI icons (HUD resources, dock) ──
  const uiIds = Object.keys(UI_ICONS);
  const uiSheet = new PixelCanvas(T * uiIds.length, T);
  const uiIndex: Record<string, number> = {};
  uiIds.forEach((id, i) => {
    uiIndex[id] = i;
    uiSheet.blit(shadeIcon(UI_ICONS[id]), i * T, 0);
  });
  uiSheet.save(join(OUT, "ui", "icons.png"));
  uiSheet.scaled(4).save(join(ROOT, "tools", "art", "preview", "ui-icons.png"));

  writeFileSync(
    join(OUT, "manifest.json"),
    JSON.stringify({ tile: T, animals: { frames: 2, rows }, buildings: bmeta, items: iconIndex, ui: uiIndex, decorCount: DECOR_KINDS + 1, tree: { w: TREE_W, h: TREE_H, kinds: TREE_KINDS } }, null, 1),
  );

  // ── contact sheet for docs ──
  const preview = new PixelCanvas(300, 150);
  preview.rect(0, 0, 300, 150, "#2f3b24");
  V.forEach((v, i) => preview.blit(renderAnimalFrame(fam[v.speciesId], v.look, 0, i + 1), 4 + (i % 12) * 18, 4 + Math.floor(i / 12) * 18));
  preview.blit(sheet, 4, 64);
  let x = 4;
  for (const id of ["coop", "pen", "warehouse", "egg_packer", "textile_mill"]) {
    const b = buildings.buildings.find((bb) => bb.id === id)!;
    const s = buildingSprite(id, b.w, b.h);
    if (x + s.w > 300) break;
    preview.blit(s, x, 84);
    x += s.w + 4;
  }
  preview.scaled(3).save(join(ROOT, "screenshots", "sprite-sheet.png"));

  // ── favicon: the blue-tier Poule Néon on a dark tile, 2× ──
  const fav = new PixelCanvas(T, T);
  fav.rect(0, 0, T, T, "#14110e");
  const neon = V.findIndex((v) => v.id === "poule_neon");
  fav.blit(renderAnimalFrame(fam[V[neon].speciesId], V[neon].look, 0, neon + 1), 0, 0);
  fav.scaled(2).save(join(ROOT, "public", "favicon.png"));
  console.log(`sprites: ${V.length} varieties, ${Object.keys(bmeta).length} buildings, ${itemList.length} icons (${codexCount} from Codex batch, ${Object.keys(handIcons).length + Object.keys(handIcons4).length} hand-authored, ${Object.keys(handIcons5).length} recoloured from hand-authored, ${itemList.length - Object.keys(icons).length} fallback)`);
}

function fallbackIcon(c: PixelCanvas, i: number) {
  c.ellipse(8, 9, 5, 5, ["#e8e2d4", "#8a929b", "#d2b07a", "#5a4230"][i % 4]);
  c.outline("#16130f");
}

main();
