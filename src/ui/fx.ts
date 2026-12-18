/**
 * DOM "juice": items flying to the stock counter, coins flying to the money
 * counter, floating numbers, counter pulses. Pure feedback — never touches
 * the simulation. Honours the reduced-motion setting.
 */
import { itemIcon } from "./widgets";
import { store } from "./store";
import { sfx } from "./audio";

let layer: HTMLDivElement | null = null;
const MAX_LIVE = 90;
let live = 0;

function fxLayer(): HTMLDivElement {
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "fx";
    document.body.appendChild(layer);
  }
  return layer;
}

const reduced = () => store.settings.reducedMotion;

function center(sel: string): { x: number; y: number } | null {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function pulse(sel: string, color = "#e9c34a") {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el || reduced()) return;
  el.animate(
    [
      { transform: "translateY(-50%) scale(1)", filter: `drop-shadow(0 0 0 ${color}00)` },
      { transform: "translateY(-50%) scale(1.28) rotate(-6deg)", filter: `drop-shadow(0 0 8px ${color})`, offset: 0.35 },
      { transform: "translateY(-50%) scale(1)", filter: `drop-shadow(0 0 0 ${color}00)` },
    ],
    { duration: 380, easing: "cubic-bezier(.2,1.6,.4,1)" },
  );
}

/** Rising, fading label at a screen position. */
export function floatText(x: number, y: number, html: string, cls = "gain") {
  if (live > MAX_LIVE) return;
  const el = document.createElement("div");
  el.className = `fx-float ${cls}`;
  el.innerHTML = html;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  fxLayer().appendChild(el);
  live++;
  const rise = reduced() ? 10 : 46;
  el.animate(
    [
      { transform: "translate(-50%, 0) scale(.6)", opacity: 0 },
      { transform: "translate(-50%, -12px) scale(1.25)", opacity: 1, offset: 0.18 },
      { transform: `translate(-50%, -${rise * 0.7}px) scale(1)`, opacity: 1, offset: 0.7 },
      { transform: `translate(-50%, -${rise}px) scale(.95)`, opacity: 0 },
    ],
    { duration: 1100, easing: "ease-out" },
  ).onfinish = () => {
    el.remove();
    live--;
  };
}

/**
 * Burst of sprites from (x,y) that then home onto a HUD element.
 * Each landing plays a soft tick and pulses the target.
 */
function flyTo(html: string, n: number, x: number, y: number, targetSel: string, color: string, onLandSfx: boolean) {
  const target = center(targetSel);
  if (!target || reduced()) {
    pulse(targetSel, color);
    return;
  }
  n = Math.min(n, 8, MAX_LIVE - live);
  for (let i = 0; i < n; i++) {
    const el = document.createElement("div");
    el.className = "fx-fly";
    el.innerHTML = html;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    fxLayer().appendChild(el);
    live++;
    const ang = (i / n) * Math.PI * 2 + Math.random() * 0.8;
    const r = 26 + Math.random() * 22;
    const bx = Math.cos(ang) * r;
    const by = Math.sin(ang) * r - 18;
    const dx = target.x - x;
    const dy = target.y - y;
    const dur = 620 + Math.random() * 220 + i * 40;
    el.animate(
      [
        { transform: "translate(-50%,-50%) scale(.3)", opacity: 0.4 },
        { transform: `translate(calc(-50% + ${bx}px), calc(-50% + ${by}px)) scale(1.25)`, opacity: 1, offset: 0.28, easing: "cubic-bezier(.5,0,.9,.6)" },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.55)`, opacity: 0.9 },
      ],
      { duration: dur, easing: "ease-out" },
    ).onfinish = () => {
      el.remove();
      live--;
      pulse(targetSel, color);
      if (onLandSfx) sfx("land");
    };
  }
}

export function itemsToStock(itemId: string, n: number, x: number, y: number) {
  flyTo(itemIcon(itemId, 1.5), n, x, y, "#hud [data-hud=stock]", "#8fd0ff", true);
}

export function coinsToMoney(amount: number, x: number, y: number) {
  const n = Math.max(1, Math.min(8, Math.round(Math.log2(amount + 1))));
  flyTo(`<span class="fx-coin">¢</span>`, n, x, y, "#hud [data-hud=money]", "#e9c34a", true);
}

/** Animated money counter: eases the displayed value toward the real one. */
export class MoneyTicker {
  shown: number;
  private from: number;
  private to: number;
  private t0 = 0;
  constructor(v: number) {
    this.shown = this.from = this.to = v;
  }
  update(real: number, now: number): number {
    if (real !== this.to) {
      this.from = this.shown;
      this.to = real;
      this.t0 = now;
    }
    const dur = Math.min(900, 250 + Math.abs(this.to - this.from) * 2);
    const k = reduced() ? 1 : Math.min(1, (now - this.t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    this.shown = Math.round(this.from + (this.to - this.from) * e);
    return this.shown;
  }
}
