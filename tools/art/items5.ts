// Item icons added in 0.11 (14 new products). These are NOT new drawings: each one reuses the
// pixel rows of a hand-drawn icon from items3/items4 with a new palette, so the shape matches
// the product family (egg, fibre, milk, jar, antler, feather). Not Codex output.
import { ITEM_ICONS_3 } from "./items3";
import { ITEM_ICONS_4 } from "./items4";

type Icon = { palette: Record<string, string>; rows: string[] };
const base: Record<string, Icon> = { ...ITEM_ICONS_3, ...ITEM_ICONS_4 };
const re = (from: string, palette: Record<string, string>): Icon => ({ palette: { ...base[from].palette, ...palette }, rows: base[from].rows });

export const ITEM_ICONS_5: Record<string, Icon> = {
  partridge_egg: re("quail_egg", { s: "#8a7a5a", l: "#d8c8a0", w: "#f4ead0", d: "#6a5034" }),
  chinchilla_hair: re("angora", { s: "#7a7e88", l: "#b4b8c2", w: "#e2e6ee", p: "#9aa0ac" }),
  mealworm: re("cricket_flour", { w: "#f8e8c0", l: "#e0c080", b: "#b89050", s: "#7a5a30", a: "#c8963a", d: "#5a4020" }),
  chrysalis: re("silk_cocoon", { w: "#e8fff0", l: "#a8e0b8", b: "#6ab088", s: "#3a7a58" }),
  camel_fiber: re("yak_down", { d: "#6a4a2a", b: "#9a7448", l: "#c49c6a", w: "#e4c494" }),
  guanaco_fiber: re("yak_down", { d: "#7a4a2a", b: "#b0703e", l: "#d4975e", w: "#f0c08a" }),
  eland_milk: re("moose_milk", { l: "#f8f2e4", b: "#e0d0b0", s: "#b49a70", a: "#8a6a3a" }),
  cassowary_egg: re("emu_egg", { s: "#1a3a2a", b: "#2a6a48", l: "#4a9a6a", w: "#8ad0a0" }),
  iguana_egg: re("croc_egg", { l: "#f4f0e4", b: "#e0d8c0", s: "#b0a684", d: "#d8d0b4" }),
  prism_nectar: re("honey", { w: "#ffe8ff", l: "#e88ae8", b: "#b05ac8", s: "#6a2a8a", d: "#ffb0f0" }),
  crystal_slime: re("snail_slime", { w: "#f4f8ff", l: "#c8e0ff", b: "#88b0e8", s: "#4a70b0", d: "#e0f0ff" }),
  ember_fluff: re("angora", { s: "#c8582a", l: "#ff9a4a", w: "#ffe0a0", p: "#ff6a2a" }),
  moon_antler: re("antler", { s: "#6a74a8", b: "#a8b4e8", l: "#e8ecff" }),
  storm_feather: re("peacock_feather", { g: "#3a4a6a", l: "#6a7aa0", y: "#ffe84a", b: "#2a3a5a", d: "#101a30", q: "#9aa4bc" }),
};
