/** Small HTML builders shared by the DOM panels. */
import type { VarietyDef } from "../core/catalog";
import { STARS_PER_TIER, TIER_STYLES, type RarityTier } from "../core/rarity";
import { t } from "../i18n/i18n";
import manifest from "../../public/assets/manifest.json";

export function esc(s: string | number): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Animal sprite from the sheet, pixel-perfect at an integer scale. */
export function spriteHTML(varietyId: string, scale = 3, opts: { silhouette?: boolean; frame?: number } = {}): string {
  const row = (manifest.animals.rows as Record<string, number>)[varietyId] ?? 0;
  const s = 16 * scale;
  const style = [
    `width:${s}px`,
    `height:${s}px`,
    `background-image:url(assets/sprites/animals.png)`,
    `background-size:${32 * scale}px ${manifest.animals && Object.keys(manifest.animals.rows).length * 16 * scale}px`,
    `background-position:-${(opts.frame ?? 0) * s}px -${row * s}px`,
  ].join(";");
  return `<span class="sprite${opts.silhouette ? " silhouette" : ""}" style="${style}"></span>`;
}

export function itemIcon(itemId: string, scale = 2): string {
  const idx = (manifest.items as Record<string, number>)[itemId] ?? 0;
  const n = Object.keys(manifest.items).length;
  const s = 16 * scale;
  return `<span class="sprite icon" style="width:${s}px;height:${s}px;background-image:url(assets/ui/items.png);background-size:${n * s}px ${s}px;background-position:-${idx * s}px 0"></span>`;
}

export function starsHTML(tier: RarityTier, stars: number): string {
  return `<span class="stars">${"★".repeat(stars)}<span class="off">${"☆".repeat(STARS_PER_TIER - stars)}</span></span>`;
}

/** Compact rarity badge: tier glyph + local stars, coloured by tier. Never colour alone. */
export function rarityBadge(v: { tier: RarityTier; stars: number; rank: number }, detailed = false): string {
  const st = TIER_STYLES[v.tier];
  const title = `${t(st.labelKey)} ${"★".repeat(v.stars)} — ${t("insp.rank", { rank: v.rank })}`;
  const extra = detailed ? ` <span class="tiername">${t(st.labelKey)}</span> <span class="rank">${t("insp.rank", { rank: v.rank })}</span>` : "";
  return `<span class="rb tier-${v.tier}" title="${esc(title)}"><span class="glyph">${st.symbol}</span>${starsHTML(v.tier, v.stars)}${extra}</span>`;
}

export function varietyName(v: VarietyDef, discovered: boolean): string {
  if (discovered) return esc(v.displayName);
  return v.secret ? `<i>${t("enc.secret")}</i>` : "???";
}

export function bar(frac: number, cls = ""): string {
  const p = Math.max(0, Math.min(1, frac)) * 100;
  return `<span class="bar ${cls}"><span style="width:${p.toFixed(1)}%"></span></span>`;
}

export function sparkline(values: number[], ref: number, w = 90, h = 22): string {
  if (values.length < 2) return "";
  const lo = Math.min(...values, ref) * 0.95;
  const hi = Math.max(...values, ref) * 1.05;
  const x = (i: number) => (i / (values.length - 1)) * (w - 2) + 1;
  const y = (v: number) => h - 1 - ((v - lo) / (hi - lo || 1)) * (h - 2);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = values[values.length - 1];
  const col = last >= ref ? "#7dbf5a" : "#e75c62";
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><line x1="0" x2="${w}" y1="${y(ref)}" y2="${y(ref)}" stroke="#5b626b" stroke-dasharray="2 2"/><polyline fill="none" stroke="${col}" stroke-width="1.5" points="${pts}"/></svg>`;
}

export function secs(ticks: number, tps: number): number {
  return Math.max(0, Math.ceil(ticks / tps));
}

/** Shaded pixel UI icon (HUD resources, dock buttons). */
export function uiIcon(id: string, scale = 2): string {
  const ui = (manifest as unknown as { ui: Record<string, number> }).ui;
  const idx = ui[id] ?? 0;
  const n = Object.keys(ui).length;
  const s = 16 * scale;
  return `<span class="sprite uic" style="width:${s}px;height:${s}px;background-image:url(assets/ui/icons.png);background-size:${n * s}px ${s}px;background-position:-${idx * s}px 0"></span>`;
}
