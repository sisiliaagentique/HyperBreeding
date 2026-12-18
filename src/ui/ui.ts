/**
 * DOM user interface: HUD, toolbar, contextual inspector, panels, toasts,
 * tutorial and dialogs. Reads simulation state; every change goes through
 * Sim commands. Event handling is delegated through data-act attributes.
 */
import type { Sim } from "../simulation/sim";
import { TUTORIAL_STEPS, MAX_DOCK } from "../simulation/sim";
import type { AnimalInstance, BuildingInstance } from "../simulation/state";
import { RARITY_TIERS, TIER_STYLES, byRarityAsc, byRarityDesc, rarityFromRank, type RarityTier } from "../core/rarity";
import { fmtMoney, fmtNum, fmtPct, setLang, t, tLog } from "../i18n/i18n";
import { store } from "./store";
import { morph } from "./morph";
import { uiApi } from "./api";
import { sfx, type SfxName } from "./audio";
import { MoneyTicker, coinsToMoney, floatText, itemsToStock } from "./fx";
import { bar, esc, itemIcon, rarityBadge, secs, sparkline, spriteHTML, starsHTML, uiIcon, varietyName } from "./widgets";

/** Lilita One has no narrow no-break space: group digits with a plain space instead. */
const hudNum = (n: number) => fmtNum(Math.floor(n)).replace(/[\u202f\u00a0]/g, " ");
/** 1234 → "1,2k" for small badges. */
const shortMoney = (n: number) =>
  (n < 1000 ? String(Math.round(n)) : n < 1_000_000 ? `${fmtNum(n / 1000, n < 10_000 ? 1 : 0)}k` : `${fmtNum(n / 1_000_000, 1)}M`).replace(/[\u202f\u00a0]/g, " ");

type PanelId = "market" | "animals" | "research" | "encyclopedia" | "production" | "settings" | "rarity" | "build" | "family" | null;

export interface UiHost {
  save(): void;
  reload(): void;
  reset(): void;
  exportSave(): string;
  importSave(text: string): void;
  zoom(step: number): void;
  ghostInfo(): { ok: boolean; error?: string; params?: Record<string, string | number>; cost?: number } | null;
}

/** In-game duration (24 h per in-game day) for a tick count. */
function gameDuration(ticks: number, ticksPerDay: number): string {
  const hours = Math.max(0, Math.ceil((ticks / ticksPerDay) * 24));
  const d = Math.floor(hours / 24);
  const h = hours % 24;
  return d > 0 ? `${d} j ${h} h` : `${h} h`;
}


/** research tree branches (rows of the tree), top to bottom */
const RESEARCH_BRANCHES = ["husbandry", "genetics", "fauna", "processing", "logistics", "trade"] as const;
const RESEARCH_BRANCH: Record<string, (typeof RESEARCH_BRANCHES)[number]> = {
  husbandry: "husbandry", productivity: "husbandry", microlivestock: "husbandry",
  genetics_1: "genetics", genetics_2: "genetics", biolab: "genetics", sericulture: "genetics", bioengineering: "genetics", bioengineering_2: "genetics",
  exotic_fauna: "fauna", aviary: "fauna", tundra: "fauna", andes: "fauna", tropics: "fauna",
  dairy_processing: "processing", meat_processing: "processing", textile: "processing", down_processing: "processing", biogas: "processing",
  automation_1: "logistics", logistics_2: "logistics", auto_shipping: "logistics", storage_2: "logistics", merchant_network: "trade",
  troughs: "husbandry", troughs_2: "husbandry", husbandry_2: "husbandry", husbandry_3: "husbandry", vet_care: "husbandry", vet_clinic: "husbandry",
  productivity_2: "husbandry", productivity_3: "husbandry", coop_heating: "husbandry", pen_pasture: "husbandry", exotic_climate: "husbandry", lab_incubators: "husbandry",
  nursery: "genetics", nursery_2: "genetics", fertility: "genetics", genetics_3: "genetics", genetics_4: "genetics",
  fast_motors: "processing", lean_lines: "processing", quality_label: "processing", terroir: "processing",
  storage_3: "logistics", storage_4: "logistics", logistics_3: "logistics",
  order_desk: "trade", loyalty: "trade", haggling: "trade", animal_broker: "trade", caravans: "trade",
};
const RESEARCH_BRANCH_ICON: Record<string, string> = { husbandry: "animals", genetics: "dna", fauna: "parcel", processing: "production", logistics: "crate", trade: "market" };

export class UI {
  private panel: PanelId = null;
  private shopTab: "coop" | "merchant" | "auction" | "dock" = "coop";
  private marketTab: "sell" | "orders" = "sell";
  /** animal whose family tree is shown */
  private familyOf: string | null = null;
  private coopHabitat: "" | "coop" | "pen" | "exotic" | "lab" = "";
  /** research branch shown in the tree ("" = every branch) */
  private researchLane = "husbandry";
  private encFilter = { species: "", tier: "", found: false, sort: "species", q: "" };
  private encDetail: string | null = null;
  private buildCat: "enclosure" | "industry" | "logistics" = "enclosure";
  private lastLog = 0;
  private dirty = true;
  private money = new MoneyTicker(0);
  private lastActionAt: { x: number; y: number } | null = null;
  private earnedAtDayStart = 0;
  private el = (id: string) => document.getElementById(id)!;

  constructor(private sim: Sim, private host: UiHost) {
    setLang(store.settings.lang);
    this.applyScale();
    uiApi.confirm = (text, yes, danger) => this.confirm(text, yes, danger);
    uiApi.error = (key, params) => {
      sfx("error");
      this.toast(t(key, params), "error");
    };
    uiApi.sfx = sfx;
    uiApi.itemsToStock = itemsToStock;
    uiApi.coinsToMoney = coinsToMoney;
    uiApi.floatText = floatText;
    this.money = new MoneyTicker(Math.floor(sim.state.money));
    this.earnedAtDayStart = sim.state.stats.totalEarned;
    sim.events.on("earned", (e) => {
      if (e.source !== "sale" && e.source !== "animal" && e.source !== "order") return;
      // market / animal sales are triggered from the DOM: burst from the clicked control
      const from = this.lastActionAt ?? { x: innerWidth / 2, y: innerHeight / 2 };
      sfx("cash", { amount: e.source === "order" ? e.amount * 3 : e.amount });
      if (e.source === "order") sfx("discover", { delay: 0.12 });
      floatText(from.x, from.y - 10, `+${fmtNum(e.amount)} ¢`, "gain big");
      coinsToMoney(e.amount, from.x, from.y);
    });
    this.lastLog = sim.state.log.length ? sim.state.log[sim.state.log.length - 1].tick : 0;
    sim.events.on("log", (e) => this.onLog(e.text, e.kind, e.rank));
    sim.events.on("tutorial", () => (this.dirty = true));
    store.events.on("select", () => this.renderInspector(true));
    store.events.on("moveMode", () => {
      this.renderInspector(true);
      this.renderModeBar();
    });
    store.events.on("tool", () => this.renderToolbar());
    store.events.on("toast", (x) => this.toast(x.text, x.kind, x.rank));
    this.bind();
    this.renderToolbar();
    this.renderInspector(true);
    let last = 0;
    const loop = (now: number) => {
      const shown = this.money.shown;
      this.money.update(Math.floor(this.sim.state.money), now);
      if (this.money.shown !== shown) {
        const m = document.querySelector("#hud [data-hud-num=money]");
        if (m) m.textContent = hudNum(this.money.shown);
      }
      if (now - last > 250) {
        last = now;
        this.renderHUD();
        this.renderInspector(false);
        this.renderPanel(false);
        this.renderTutorial();
        this.renderNight();
        this.renderGhostTip();
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ───────────────────────────── plumbing ─────────────────────────────

  private applyScale() {
    document.documentElement.style.setProperty("--ui-scale", String(store.settings.uiScale));
    document.body.classList.toggle("reduced-motion", store.settings.reducedMotion);
  }

  private focusedIn(id: string) {
    const a = document.activeElement;
    return !!a && this.el(id).contains(a) && (a.tagName === "INPUT" || a.tagName === "SELECT" || a.tagName === "TEXTAREA");
  }

  private result(r: { ok: boolean; error?: string; params?: Record<string, string | number> }, okSfx: SfxName | null = "click") {
    if (r.ok) {
      if (okSfx) sfx(okSfx);
    } else uiApi.error(r.error!, r.params);
    this.dirty = true;
    this.renderInspector(true);
    this.renderPanel(true);
    return r.ok;
  }

  /** true while a mouse button is held: DOM must not be replaced mid-click or the click is lost */
  private pointerDown = false;
  private lastPanelRender = 0;

  private bind() {
    document.addEventListener("pointerdown", () => (this.pointerDown = true), true);
    document.addEventListener("pointerup", () => setTimeout(() => (this.pointerDown = false), 0), true);
    document.addEventListener("click", (ev) => {
      const target = (ev.target as HTMLElement).closest<HTMLElement>("[data-act]");
      if (!target) return;
      ev.preventDefault();
      this.act(target.dataset.act!, target.dataset, target);
    });
    document.addEventListener("change", (ev) => {
      const target = ev.target as HTMLInputElement;
      const act = target.dataset.change;
      if (!act) return;
      this.change(act, target);
    });
    document.addEventListener("input", (ev) => {
      const target = ev.target as HTMLInputElement;
      if (target.dataset.input === "encq") {
        this.encFilter.q = target.value;
        this.renderPanel(true, true);
      }
    });
    document.addEventListener("keydown", (ev) => {
      const a = document.activeElement;
      if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA")) {
        if (ev.key === "Escape") (a as HTMLElement).blur();
        return;
      }
      if (ev.key === "Escape") {
        if (store.moveAnimal) store.setMoveAnimal(null);
        else if (!this.el("dialog").classList.contains("hidden")) this.closeDialog();
        else if (this.panel) this.openPanel(null);
        else if (store.tool !== "select") store.setTool("select");
        else store.select(null);
      } else if (ev.key === " ") {
        ev.preventDefault();
        this.sim.state.speed = this.sim.state.speed === 0 ? 1 : 0;
      } else if (ev.key === "1" || ev.key === "2" || ev.key === "3") {
        this.sim.state.speed = [1, 2, 4][Number(ev.key) - 1];
      } else if (ev.key === "b" || ev.key === "B") this.openPanel(this.panel === "build" ? null : "build");
      else if (ev.key === "m" || ev.key === "M") this.openPanel(this.panel === "market" ? null : "market");
      else if (ev.key === "e" || ev.key === "E") this.openPanel(this.panel === "encyclopedia" ? null : "encyclopedia");
      else if (ev.key === "c" || ev.key === "C") this.act("collectAll", {} as DOMStringMap, document.body);
      else if (ev.key === "v" || ev.key === "V") this.act("sellAll", {} as DOMStringMap, document.body);
      else if (ev.key === "+" || ev.key === "=") this.host.zoom(1);
      else if (ev.key === "-") this.host.zoom(-1);
    });
  }

  private openPanel(p: PanelId) {
    this.panel = p;
    this.encDetail = null;
    if (p !== "build" && store.tool === "build") store.setTool("select");
    this.renderPanel(true);
    this.renderToolbar();
  }

  private act(act: string, d: DOMStringMap, el: HTMLElement) {
    const sim = this.sim;
    if (el !== document.body) {
      const r = el.getBoundingClientRect();
      this.lastActionAt = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    } else this.lastActionAt = null;
    switch (act) {
      case "panel":
        this.openPanel(this.panel === d.id ? null : (d.id as PanelId));
        break;
      case "closePanel":
        this.openPanel(null);
        break;
      case "tool":
        store.setTool(d.id as "select" | "demolish" | "parcel");
        if (this.panel === "build") this.openPanel(null);
        break;
      case "buildCat":
        this.buildCat = d.id as typeof this.buildCat;
        this.renderPanel(true);
        break;
      case "build":
        store.setTool("build", d.id!);
        if (d.id === "conveyor") store.dir = store.dir ?? 0;
        this.panel = null;
        this.renderPanel(true);
        this.toast(t(d.id === "conveyor" ? "build.hintDrag" : "build.hint"), "info");
        break;
      case "speed":
        sim.state.speed = Number(d.v);
        break;
      case "save":
        this.host.save();
        this.toast(t("set.saved"), "info");
        break;
      case "collectAll": {
        const r = sim.collectAll(); // the scene animates each "collected" event
        if (r.ok && r.value === 0) sfx("click");
        else if (!r.ok) uiApi.error(r.error, r.params);
        break;
      }
      case "collect":
        this.result(sim.collect(d.id!), null);
        break;
      case "sellAll": {
        const q = sim.sellAllQuote();
        if (q.items === 0) {
          uiApi.error("err.nothingToSell");
          break;
        }
        const r = sim.sellAll(); // no confirmation: one tap sells the whole stock
        if (r.ok) this.toast(t("hud.sellAllDone", { n: fmtNum(r.value.items), money: fmtMoney(r.value.revenue) }), "sale");
        else uiApi.error(r.error, r.params);
        break;
      }
      case "sell":
        this.result(sim.sellItem(d.item!, Math.min(Number(d.qty), sim.state.inventory[d.item!] ?? 0) || Number(d.qty)), null);
        break;
      case "deselect":
        store.select(null);
        break;
      case "selectAnimal":
        store.select({ kind: "animal", id: d.id! });
        break;
      case "family":
        this.familyOf = d.id!;
        store.select(null); // the tree needs the room of the inspector
        this.openPanel("family");
        break;
      case "selectBuilding": {
        store.select({ kind: "building", id: d.id! });
        const b = sim.state.buildings[d.id!];
        if (b) store.events.emit("focus", { x: b.x + 1, y: b.y + 1 });
        break;
      }
      case "pick": {
        const id = d.id!;
        const i = store.breedPick.indexOf(id);
        if (i >= 0) store.breedPick.splice(i, 1);
        else {
          store.breedPick.push(id);
          if (store.breedPick.length > 2) store.breedPick.shift();
        }
        this.renderInspector(true);
        break;
      }
      case "breed": {
        const [a, b] = store.breedPick;
        if (this.result(sim.startBreeding(a, b))) store.breedPick = [];
        break;
      }
      case "sellAnimal": {
        const a = sim.state.animals[d.id!];
        if (!a) break;
        const v = sim.cat.variety(a.varietyId);
        this.confirm(`${esc(a.name)} (${esc(v.displayName)}) → ${fmtMoney(sim.animalSellPrice(a))} ?`, () => {
          if (this.result(sim.sellAnimal(a.id), null)) store.select(a.enclosureId ? { kind: "building", id: a.enclosureId } : null);
        });
        break;
      }
      case "process": {
        const a = sim.state.animals[d.id!];
        if (!a) break;
        const v = sim.cat.variety(a.varietyId);
        const sp = sim.cat.speciesOf(a.varietyId);
        const qty = sim.isAdult(a) ? sp.meatYield : Math.max(1, Math.floor(sp.meatYield / 2));
        let text = t("insp.processConfirm", { name: esc(a.name), qty });
        if (v.rank > 5) text += `<br><b class="warn">${t("insp.processRare", { tier: t(TIER_STYLES[v.tier].labelKey), stars: "★".repeat(v.stars) })}</b>`;
        this.confirm(text, () => {
          if (this.result(sim.slaughter(a.id))) store.select(null);
        }, true);
        break;
      }
      case "researchLane":
        this.researchLane = d.id ?? "";
        this.renderPanel(true);
        break;
      case "coopHab":
        this.coopHabitat = (d.id ?? "") as typeof this.coopHabitat;
        this.renderPanel(true);
        break;
      case "moveMode":
        store.setMoveAnimal(store.moveAnimal === d.id ? null : d.id!);
        sfx("click");
        break;
      case "moveTo": {
        const ok = this.result(sim.moveAnimal(d.id!, d.to!), "land");
        if (ok) {
          store.setMoveAnimal(null);
          this.toast(t("move.done", { name: sim.state.animals[d.id!]?.name ?? "", place: sim.def(sim.state.buildings[d.to!]).name }), "info");
        }
        break;
      }
      case "rename": {
        const input = el.parentElement?.querySelector("input") as HTMLInputElement | null;
        if (input) this.result(sim.renameAnimal(d.id!, input.value));
        break;
      }
      case "load":
        this.result(sim.loadMachine(d.id!));
        break;
      case "rotate":
        this.result(sim.rotate(d.id!));
        break;
      case "demolish": {
        const b = sim.state.buildings[d.id!];
        if (!b) break;
        const def = sim.def(b);
        this.confirm(t("demolish.confirm", { name: def.name, refund: Math.floor(def.cost / 2) }), () => this.result(sim.demolish(b.id), "demolish"), true);
        break;
      }
      case "buyCoop":
        this.result(sim.buyFromCoop(d.id!), "coin");
        break;
      case "buyOffer":
        this.result(sim.buyMerchantOffer(Number(d.i)), "coin");
        break;
      case "bid":
        this.result(sim.placeBid(Number(d.v)), "coin");
        break;
      case "marketTab":
        this.marketTab = d.id as typeof this.marketTab;
        sfx("click");
        this.renderPanel(true);
        break;
      case "deliverOrder":
        this.result(sim.deliverOrder(d.id!), null);
        break;
      case "dismissOrder":
        this.result(sim.dismissOrder(d.id!));
        break;
      case "shopTab":
        this.shopTab = d.id as typeof this.shopTab;
        this.renderPanel(true);
        break;
      case "research":
        if (this.result(sim.doResearch(d.id!), "research") && this.lastActionAt) {
          floatText(this.lastActionAt.x, this.lastActionAt.y - 12, t("fx.researched"), "research");
        }
        break;
      case "encDetail":
        this.encDetail = d.id ?? null;
        this.renderPanel(true);
        break;
      case "encSort":
        this.encFilter.sort = d.id!;
        this.renderPanel(true);
        break;
      case "tutoSkip":
        sim.skipTutorial();
        break;
      case "dialogYes":
        this.dialogYes?.();
        this.closeDialog();
        break;
      case "dialogNo":
        this.closeDialog();
        break;
      case "setSave":
        this.host.save();
        this.toast(t("set.saved"), "info");
        break;
      case "setLoad":
        this.host.reload();
        break;
      case "setReset":
        this.confirm(t("set.resetConfirm"), () => this.host.reset(), true);
        break;
      case "setExport": {
        const blob = new Blob([this.host.exportSave()], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `hyperbreeding-day${sim.day}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        break;
      }
      case "setImport":
        (this.el("importFile") as HTMLInputElement).click();
        break;
      case "zoom":
        this.host.zoom(Number(d.v));
        break;
      case "focusDock":
        this.shopTab = "dock";
        this.openPanel("animals");
        break;
      case "placeDock": {
        const sel = el.closest(".move")?.querySelector("select") as HTMLSelectElement | null;
        if (sel?.value) this.result(sim.moveAnimal(d.id!, sel.value));
        break;
      }
    }
  }

  private change(act: string, el: HTMLInputElement) {
    const s = store.settings;
    const sim = this.sim;
    switch (act) {
      case "recipe": {
        const r = sim.setRecipe(el.dataset.id!, el.value);
        this.result(r);
        break;
      }
      case "filter":
        this.result(sim.setFilter(el.dataset.id!, el.value || null));
        break;
      case "volume": s.volume = Number(el.value); break;
      case "uiScale": s.uiScale = Number(el.value); break;
      case "lang": s.lang = el.value as "fr" | "en"; setLang(s.lang); break;
      case "motion": s.reducedMotion = el.checked; break;
      case "grid": s.grid = el.checked; break;
      case "perf": s.maxAnimated = Number(el.value); break;
      case "encSpecies": this.encFilter.species = el.value; break;
      case "encTier": this.encFilter.tier = el.value; break;
      case "encFound": this.encFilter.found = el.checked; break;
      case "importFile": {
        const f = el.files?.[0];
        if (f) f.text().then((txt) => this.host.importSave(txt));
        return;
      }
    }
    if (["volume", "uiScale", "lang", "motion", "grid", "perf"].includes(act)) {
      store.saveSettings();
      this.applyScale();
      this.renderToolbar();
    }
    this.renderPanel(true);
  }

  // ───────────────────────────── dialogs & toasts ─────────────────────────────

  private dialogYes: (() => void) | null = null;

  confirm(html: string, yes: () => void, danger = false) {
    this.dialogYes = yes;
    const d = this.el("dialog");
    d.innerHTML = `<div class="box"><p>${html}</p><div class="row end"><button data-act="dialogNo">${t("confirm.no")}</button><button class="${danger ? "danger" : "primary"}" data-act="dialogYes">${t("confirm.yes")}</button></div></div>`;
    d.classList.remove("hidden");
    (d.querySelector(".primary, .danger") as HTMLElement)?.focus();
  }

  private closeDialog() {
    this.dialogYes = null;
    this.el("dialog").classList.add("hidden");
  }

  toast(text: string, kind = "info", rank?: number) {
    const box = this.el("toasts");
    const div = document.createElement("div");
    div.className = `toast ${kind}`;
    if (rank) {
      const r = rarityFromRank(rank);
      div.classList.add(`tier-${r.tier}`);
    }
    div.innerHTML = text;
    box.prepend(div);
    while (box.children.length > 6) box.lastChild?.remove();
    setTimeout(() => div.classList.add("fade"), kind === "mutation" ? 9000 : 4500);
    setTimeout(() => div.remove(), kind === "mutation" ? 10000 : 5500);
  }

  private resolveLogParam = (k: string, v: string | number) => {
    if (k === "variety" && typeof v === "string" && this.sim.cat.varieties.has(v)) {
      const vd = this.sim.cat.variety(v);
      return `<b class="tier-${vd.tier}-text">${esc(vd.displayName)}</b> ${rarityBadge(vd)}`;
    }
    if (k === "id" && typeof v === "string" && this.sim.cat.research.has(v)) return this.sim.cat.res(v).name;
    if (k === "step") return t(`tuto.${v}`);
    if (k === "name") return esc(v);
    if (typeof v === "number" && (k === "price" || k === "cost" || k === "amount" || k === "aid" || k === "reward")) return fmtNum(v);
    return v;
  };

  private onLog(text: string, kind: string, rank?: number) {
    if (text.startsWith("log.upkeepPaid") || text.startsWith("log.upkeepFailed")) {
      // daily report: what the farm earned vs what the animals cost (saturation shows up here first)
      const earned = Math.round(this.sim.state.stats.totalEarned - this.earnedAtDayStart);
      this.earnedAtDayStart = this.sim.state.stats.totalEarned;
      const cost = Number(/"cost":(\d+)/.exec(text)?.[1] ?? 0);
      const paid = text.startsWith("log.upkeepPaid");
      const net = earned - (paid ? cost : 0);
      this.lastNet = net;
      this.toast(t("day.report", { earned: fmtNum(earned), cost: fmtNum(cost), net: `${net >= 0 ? "+" : "−"}${fmtNum(Math.abs(net))}` }), net >= 0 ? "sale" : "error");
      if (paid) return;
    }
    const html = tLog(text, this.resolveLogParam);
    if (kind === "mutation") {
      sfx("mutation");
      this.banner(html, rank);
    } else if (kind === "discovery") sfx("discover");
    this.toast(html, kind, rank);
    this.dirty = true;
  }

  private banner(html: string, rank?: number) {
    const b = this.el("banner");
    const tier = rank ? rarityFromRank(rank).tier : "yellow";
    b.className = `banner tier-${tier}`;
    b.innerHTML = html;
    setTimeout(() => b.classList.add("hidden"), 5000);
  }

  // ───────────────────────────── HUD ─────────────────────────────

  /** buildings holding something "Collect all" would take */
  private readyCount(): number {
    const sim = this.sim;
    let n = 0;
    for (const b of Object.values(sim.state.buildings)) {
      const k = sim.def(b).kind;
      const buf = k === "machine" ? b.output : k === "enclosure" || k === "collector" ? b.buffer : null;
      if (!buf) continue;
      for (const q of Object.values(buf)) if (q > 0) { n++; break; }
    }
    return n;
  }

  /** CoC-style resource: capped track + stroked number + big icon overlapping its end */
  private resBar(cls: string, icon: string, hudId: string, num: string, fill: number, cap: string, title: string): string {
    return `<div class="res ${cls}" title="${esc(title)}">
      <small class="res-cap">${cap}</small>
      <div class="res-track"><span class="res-fill" style="width:${(Math.max(0, Math.min(1, fill)) * 100).toFixed(1)}%"></span><b class="num" data-hud-num="${hudId}">${num}</b></div>
      <span class="res-ico" data-hud="${hudId}">${uiIcon(icon, 3)}</span>
    </div>`;
  }

  private lastNet: number | null = null;

  private renderHUD() {
    const sim = this.sim;
    const s = sim.state;
    const ordersReady = s.orders.filter((o) => (s.inventory[o.itemId] ?? 0) >= o.qty).length;
    const ob = document.querySelector<HTMLElement>("[data-orders-badge]");
    if (ob) {
      const txt = ordersReady > 0 ? String(ordersReady) : s.orders.length > 0 ? String(s.orders.length) : "";
      ob.textContent = txt;
      ob.classList.toggle("hidden", !txt);
      ob.classList.toggle("ready", ordersReady > 0);
      ob.title = ordersReady > 0 ? t("orders.badgeReady", { n: ordersReady }) : t("orders.badgeOpen", { n: s.orders.length });
    }
    const hour = Math.floor(sim.clockHours);
    const min = Math.floor((sim.clockHours * 60) % 60);
    const time = `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
    const used = sim.inventoryUsed();
    const cap = sim.inventoryCapacity();
    const dock = sim.dockAnimals().length;
    const prog = sim.collectionProgress();
    const ready = this.readyCount();
    const stockQ = sim.sellAllQuote();
    const isDay = hour >= 6 && hour < 20;
    const speeds = [0, 1, 2, 4]
      .map((v) => `<button class="spd${s.speed === v ? " on" : ""}" data-act="speed" data-v="${v}" title="${v === 0 ? `${t("hud.pause")} (Espace)` : `×${v}`}">${v === 0 ? "❚❚" : `×${v}`}</button>`)
      .join("");
    const net = this.lastNet;
    const netTxt = net === null ? t("hud.noReport") : t("hud.yesterday", { net: `<span class="${net >= 0 ? "up" : "down"}">${net >= 0 ? "+" : "−"}${fmtNum(Math.abs(net))}</span>` });
    const full = used / cap;
    morph(this.el("hud"), `
      <div class="hud-left">
        <div class="clock" title="${esc(t("hud.dayTitle", { day: sim.day, time }))}">
          <span class="clock-ico">${uiIcon(isDay ? "sun" : "moon", 2)}</span>
          <div class="clock-txt"><b class="num">${t("hud.day", { day: sim.day })}</b><span class="time">${time}</span></div>
          <span class="clock-prog"><span style="width:${((sim.clockHours / 24) * 100).toFixed(1)}%"></span></span>
        </div>
        <div class="speeds">${speeds}</div>
      </div>
      <div class="hud-right">
        ${dock ? `<button class="alert-pill" data-act="focusDock" title="${esc(t("hud.dock", { n: dock }))}">${uiIcon("dock", 2)}<b class="num">${dock}</b></button>` : ""}
        ${this.resBar("gold", "coin", "money", hudNum(this.money.shown), 1, netTxt, t("hud.money"))}
        ${this.resBar(`stock${full >= 1 ? " full" : full >= 0.85 ? " near" : ""}`, "crate", "stock", hudNum(used), full, t("hud.max", { n: fmtNum(cap) }), t("hud.stockTitle", { used, cap }))}
        ${this.resBar("coll", "book", "coll", `${prog.found}<small>/${prog.total}</small>`, prog.found / prog.total, t("hud.collection"), t("hud.collectionTitle", { found: prog.found, total: prog.total }))}
        <div class="hud-btns">
          <button class="round" data-act="save" title="${t("hud.save")}">${uiIcon("save", 2)}</button>
          <button class="round${this.panel === "settings" ? " on" : ""}" data-act="panel" data-id="settings" title="${t("tool.settings")}">${uiIcon("settings", 2)}</button>
        </div>
      </div>
      <button class="fab collect${ready ? "" : " idle"}" data-act="collectAll" title="${t("hud.collectAll")} (C)${ready ? ` · ${t("hud.ready", { n: ready })}` : ""}">
        ${uiIcon("collect", 3)}<span class="fab-label">${t("hud.collect")}</span>
        ${ready ? `<span class="badge num">${ready}</span>` : ""}
      </button>
      <button class="fab sell${stockQ.items ? "" : " idle"}" data-act="sellAll" title="${t("hud.sellAll")} (V)${stockQ.items ? ` · ≈ ${fmtMoney(stockQ.revenue)}` : ""}">
        ${uiIcon("coin", 3)}<span class="fab-label">${t("hud.sell")}</span>
        ${stockQ.items ? `<span class="badge gold num">${shortMoney(stockQ.revenue)}</span>` : ""}
      </button>
      <div class="zoom"><button class="round" data-act="zoom" data-v="1" title="Zoom + (+)">+</button><button class="round" data-act="zoom" data-v="-1" title="Zoom − (-)">−</button></div>`);
  }

  private renderToolbar() {
    const tools: [string, string, string][] = [
      ["select", "select", t("tool.select")],
      ["build", "build", t("tool.build")],
      ["parcel", "parcel", t("tool.parcel")],
      ["demolish", "demolish", t("tool.demolish")],
    ];
    const panels: [string, string, string, string][] = [
      ["market", "market", t("tool.market"), "M"],
      ["animals", "animals", t("tool.animals"), ""],
      ["research", "research", t("tool.research"), ""],
      ["encyclopedia", "book", t("tool.encyclopedia"), "E"],
      ["production", "production", t("tool.production"), ""],
      ["rarity", "rarity", t("dock.rarity"), ""],
    ];
    const toolBtn = ([id, ic, label]: [string, string, string]) =>
      id === "build"
        ? `<button class="dk${this.panel === "build" || store.tool === "build" ? " on" : ""}" data-act="panel" data-id="build" title="${label} (B)">${uiIcon(ic, 2)}<span class="dk-l">${label}</span></button>`
        : `<button class="dk${store.tool === id && this.panel !== "build" ? " on" : ""}${id === "demolish" ? " red" : ""}" data-act="tool" data-id="${id}" title="${label}">${uiIcon(ic, 2)}<span class="dk-l">${label}</span></button>`;
    this.el("toolbar").innerHTML =
      `<div class="dk-group">${tools.map(toolBtn).join("")}</div><span class="dk-sep"></span><div class="dk-group">` +
      panels.map(([id, ic, label, key]) => `<button class="dk${this.panel === id ? " on" : ""}" data-act="panel" data-id="${id}" title="${label}${key ? ` (${key})` : ""}">${uiIcon(ic, 2)}<span class="dk-l">${label}</span>${id === "market" ? `<span class="dk-badge hidden" data-orders-badge></span>` : ""}</button>`).join("") +
      `</div>`;
  }

  private renderGhostTip() {
    const tip = this.el("ghostTip");
    const g = this.host.ghostInfo();
    if (!g || store.tool !== "build") {
      tip.classList.add("hidden");
      return;
    }
    const def = this.sim.cat.building(store.buildType!);
    tip.classList.remove("hidden");
    tip.className = g.ok ? "ok" : "bad";
    tip.innerHTML = `<b>${esc(def.name)}</b> · ${fmtMoney(def.cost)}${g.ok ? "" : ` · ${t(g.error!, g.params)}`}${def.kind === "conveyor" ? ` · ${"→↓←↑"[store.dir]}` : ""}`;
  }

  private renderNight() {
    // darker between 20:00 and 05:00
    const h = this.sim.clockHours;
    const night = h < 5 ? 1 - h / 5 : h > 20 ? (h - 20) / 4 : 0;
    this.el("night").style.opacity = String(Math.min(0.42, night * 0.42));
  }

  // ───────────────────────────── tutorial ─────────────────────────────

  private renderTutorial() {
    const s = this.sim.state;
    const el = this.el("tutorial");
    if (s.tutorialStep >= TUTORIAL_STEPS.length) {
      if (!el.dataset.done) {
        el.dataset.done = "1";
        el.innerHTML = `<b class="obj-title">✔ ${t("tuto.done")}</b>`;
        setTimeout(() => el.classList.add("hidden"), 8000);
      }
      return;
    }
    const step = TUTORIAL_STEPS[s.tutorialStep];
    const dots = TUTORIAL_STEPS.map((_, i) => `<i class="${i < s.tutorialStep ? "done" : i === s.tutorialStep ? "cur" : ""}"></i>`).join("");
    const html = `<div class="obj-head"><span class="obj-tag">${t("tuto.title")} ${s.tutorialStep + 1}/${TUTORIAL_STEPS.length}</span><span class="grow"></span><button class="link" data-act="tutoSkip">${t("tuto.skip")}</button></div>
      <b class="obj-title">${t(`tuto.${step.id}`)}</b>
      <div class="hint">${t(`tuto.${step.id}.hint`)}</div>
      <div class="obj-foot"><span class="obj-dots">${dots}</span><span class="reward">${uiIcon("coin", 1)}<b class="num">+${step.reward}</b></span></div>`;
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  // ───────────────────────────── inspector ─────────────────────────────

  private renderInspector(force: boolean) {
    if (!force && (this.pointerDown || this.focusedIn("inspector"))) return;
    const el = this.el("inspector");
    const sel = store.selection;
    const sim = this.sim;
    let html = "";
    if (sel?.kind === "building" && sim.state.buildings[sel.id]) html = this.buildingInspector(sim.state.buildings[sel.id]);
    else if (sel?.kind === "animal" && sim.state.animals[sel.id]) html = this.animalInspector(sim.state.animals[sel.id]);
    el.classList.toggle("hidden", !html);
    if (html) morph(el, html);
    const key = sel ? `${sel.kind}:${sel.id}` : "";
    if (el.dataset.sel !== key) {
      el.dataset.sel = key;
      el.scrollTop = 0;
    }
  }

  /** banner shown while choosing where to move an animal */
  private renderModeBar() {
    let bar = document.getElementById("modebar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "modebar";
      document.body.appendChild(bar);
      bar.addEventListener("click", (e) => {
        if ((e.target as HTMLElement).closest("[data-cancel]")) store.setMoveAnimal(null);
      });
    }
    const a = store.moveAnimal ? this.sim.state.animals[store.moveAnimal] : null;
    bar.classList.toggle("hidden", !a);
    if (a) bar.innerHTML = `${spriteHTML(a.varietyId, 2)}<span>${t("move.banner", { name: esc(a.name) })}</span><button data-cancel>${t("move.cancel")}</button>`;
  }

  private bufferList(buf: Record<string, number>): string {
    const entries = Object.entries(buf).filter(([, n]) => n > 0);
    if (!entries.length) return `<span class="muted">${t("insp.empty")}</span>`;
    return entries.map(([k, n]) => `<span class="chip">${itemIcon(k, 1)} ${esc(this.sim.cat.item(k).name)} ×${n}</span>`).join(" ");
  }

  private statusLabel(st: string) {
    const bad = ["outputFull", "blocked", "noOutput", "noEnclosure", "wrongInput"].includes(st);
    const wait = st === "waitingInput" || st === "noRecipe";
    return `<span class="status ${bad ? "bad" : wait ? "wait" : "good"}">${t(`status.${st}`)}</span>`;
  }

  private buildingInspector(b: BuildingInstance): string {
    const sim = this.sim;
    const def = sim.def(b);
    let body = "";
    if (def.kind === "enclosure") body = this.enclosureBody(b);
    else if (def.kind === "machine") {
      const recipe = b.recipeId ? sim.cat.recipe(b.recipeId) : null;
      const opts = (def.recipes ?? [])
        .map((r) => {
          const rd = sim.cat.recipe(r);
          return `<option value="${r}" ${r === b.recipeId ? "selected" : ""}>${esc(rd.name)}</option>`;
        })
        .join("");
      const io = recipe
        ? `${recipe.inputs.map((i) => `${i.qty}× ${itemIcon(i.itemId, 1)}`).join(" + ")} → ${recipe.outputs.map((o) => `${o.qty}× ${itemIcon(o.itemId, 1)}`).join(" + ")} · ${recipe.seconds} s`
        : "";
      body = `
        <label>${t("insp.recipe")} <select data-change="recipe" data-id="${b.id}">${opts}</select></label>
        <div class="io">${io}</div>
        <div>${t("insp.status")} : ${this.statusLabel(b.status)} · ${t("insp.rate", { n: sim.ratePerMinute(b) })}</div>
        ${b.status === "wrongInput" ? `<div class="hint warn">${t("hint.wrongInput")}</div>` : ""}
        ${recipe ? bar(b.crafting ? b.progress / recipe.seconds : 0) : ""}
        <div class="kv"><span>${t("insp.input")} (${Object.values(b.input).reduce((a, c) => a + c, 0)}/${def.inputBuffer})</span><span>${this.bufferList(b.input)}</span></div>
        <div class="kv"><span>${t("insp.output")} (${Object.values(b.output).reduce((a, c) => a + c, 0)}/${def.outputBuffer})</span><span>${this.bufferList(b.output)}</span></div>
        <div class="row"><button data-act="load" data-id="${b.id}">${t("insp.load")}</button><button data-act="collect" data-id="${b.id}">${t("insp.collect")}</button></div>`;
    } else if (def.kind === "collector") {
      const srcs = sim.collectorSources(b);
      if (b.filter && !srcs.includes(b.filter)) srcs.push(b.filter);
      const fopts = [`<option value="">${t("insp.filterAll")}</option>`, ...srcs.map((it) => `<option value="${it}" ${it === b.filter ? "selected" : ""}>${esc(sim.cat.item(it).name)}</option>`)].join("");
      body = `<label title="${t("insp.filterHint")}">${t("insp.filter")} <select data-change="filter" data-id="${b.id}">${fopts}</select></label>
        <div>${t("insp.status")} : ${this.statusLabel(b.status)} · ${t("insp.rate", { n: sim.ratePerMinute(b) })}</div>
        <div class="kv"><span>${t("insp.buffer")}</span><span>${this.bufferList(b.buffer)}</span></div>
        <div class="row"><button data-act="collect" data-id="${b.id}">${t("insp.collect")}</button></div>`;
    } else if (def.kind === "conveyor") {
      body = `<div>${t("insp.status")} : ${b.item ? this.statusLabel(b.status) : `<span class="muted">${t("insp.empty")}</span>`} · ${"→↓←↑"[b.dir]} · ${t("insp.rate", { n: sim.ratePerMinute(b) })}</div>
        ${b.item && b.status === "blocked" ? `<div class="hint warn">${t("hint.beltBlocked")}</div>` : ""}
        ${b.item ? `<div>${itemIcon(b.item.itemId, 1)} ${esc(sim.cat.item(b.item.itemId).name)}</div>` : ""}
        <div class="row"><button data-act="rotate" data-id="${b.id}">${t("insp.rotate")} (R)</button></div>`;
    } else if (def.kind === "storage" || def.kind === "shipping") {
      body = `<div>${t("insp.status")} : ${this.statusLabel(b.status)} · ${t("insp.rate", { n: sim.ratePerMinute(b) })}</div>`;
      if (def.storage) body += `<div class="muted">+${def.storage} stock</div>`;
    } else if (def.kind === "slaughter") {
      body = `<div class="muted">${esc(def.description)}</div>`;
    }
    return `<div class="head"><h3>${esc(def.name)}</h3><button class="x" data-act="deselect" title="${t("close")}">✕</button></div>
      <div class="desc clamp" title="${esc(def.description)}">${esc(def.description)}</div>${body}
      <div class="row end"><button class="danger small" data-act="demolish" data-id="${b.id}">${t("insp.demolish", { refund: Math.floor(def.cost / 2) })}</button></div>`;
  }

  private enclosureBody(b: BuildingInstance): string {
    const sim = this.sim;
    const animals = sim.animalsIn(b.id).sort(byRarityDesc((a) => sim.cat.variety(a.varietyId)));
    const breedings = sim.state.breedings.filter((x) => x.enclosureId === b.id);
    const list = animals
      .map((a) => {
        const v = sim.cat.variety(a.varietyId);
        const picked = store.breedPick.includes(a.id);
        const adult = sim.isAdult(a);
        const busy = breedings.some((x) => x.parentA === a.id || x.parentB === a.id);
        const resting = adult && !busy && a.breedCooldownUntil > sim.state.tick;
        const grow = adult ? 1 : 1 - (a.adultAtTick - sim.state.tick) / Math.max(1, sim.growSeconds(sim.cat.speciesOf(a.varietyId).id) * sim.tps);
        const tag = busy
          ? `<span class="atag love">♥ ${t("insp.tagBreeding")}</span>`
          : !adult
            ? `<span class="atag baby">${t("insp.tagBaby")} ${bar(Math.max(0, Math.min(1, grow)), "grow")}</span>`
            : resting
              ? `<span class="atag rest">${t("insp.tagRest", { secs: secs(a.breedCooldownUntil - sim.state.tick, sim.tps) })}</span>`
              : "";
        return `<li class="atile tier-${v.tier}${picked ? " picked" : ""}${adult ? "" : " young"}">
          <a class="at-main" data-act="selectAnimal" data-id="${a.id}" title="${esc(v.displayName)}">
            <span class="at-art">${spriteHTML(a.varietyId, adult ? 3 : 2)}</span>
            <b class="at-name">${esc(a.name)}</b><small class="at-var">${esc(v.displayName)}</small>
            <span class="at-rb">${rarityBadge(v)}</span>${tag}</a>
          ${adult && !busy && !resting ? `<button class="pick" data-act="pick" data-id="${a.id}" title="${t("insp.breed")}" aria-pressed="${picked}">${picked ? "♥" : "♡"}</button>` : busy ? `<span class="pick busy">♥</span>` : ""}
          ${!busy ? `<button class="at-move" data-act="moveMode" data-id="${a.id}" title="${t("insp.moveShort")}">↔</button>` : ""}</li>`;
      })
      .join("");
    let breedBox = "";
    if (store.breedPick.length === 2) {
      const [x, y] = store.breedPick;
      const can = sim.canBreed(x, y);
      const odds = sim.breedingOdds(x, y);
      const ax = sim.state.animals[x];
      const sp = ax ? sim.cat.speciesOf(ax.varietyId) : null;
      const totalMut = odds.reduce((s, o) => s + o.chance, 0);
      const oddsHtml = odds
        .map((o) => {
          const found = !!sim.state.encyclopedia[o.variety.id]?.discovered;
          return `<li>${rarityBadge(o.variety)} ${varietyName(o.variety, found)} <b>${fmtPct(o.chance)}</b></li>`;
        })
        .join("");
      const ay = sim.state.animals[y];
      const parent = (an: typeof ax) =>
        an ? `<div class="pcard">${spriteHTML(an.varietyId, 3)}<b>${esc(an.name)}</b>${rarityBadge(sim.cat.variety(an.varietyId))}</div>` : "";
      // inherit outcome: the baby takes one parent's variety
      const inheritCards = [...new Set([ax?.varietyId, ay?.varietyId].filter(Boolean) as string[])]
        .map((vid) => `<div class="ocard">${spriteHTML(vid, 2)}<small>${fmtPct((1 - totalMut) / (ax?.varietyId === ay?.varietyId ? 1 : 2))}</small></div>`)
        .join("");
      const mutCards = odds
        .map((o) => {
          const found = !!sim.state.encyclopedia[o.variety.id]?.discovered;
          return `<div class="ocard mut tier-${o.variety.tier}" title="${esc(found ? o.variety.displayName : "???")}">${spriteHTML(o.variety.id, 2, { silhouette: !found })}<small>${fmtPct(o.chance)}</small></div>`;
        })
        .join("");
      breedBox = `<div class="breed">
        <div class="couple">${parent(ax)}<div class="bigheart">♥</div>${parent(ay)}</div>
        <div class="arrow">▼ ${t("insp.babyCould")}</div>
        <div class="outcomes">${inheritCards}${mutCards}</div>
        <ul class="odds">${oddsHtml}<li class="muted">${t("insp.inherit")} : ${fmtPct(1 - totalMut)}</li></ul>
        ${can.ok ? `<button class="primary" data-act="breed">♥ ${t("insp.breedStart", { fee: can.value, secs: Math.round((sp?.breedSeconds ?? 0) * sim.effects.breedTimeMult) })}</button>` : `<div class="err">${t(can.error, can.params)}</div>`}
      </div>`;
    } else if (animals.filter((a) => sim.isAdult(a) && a.breedCooldownUntil <= sim.state.tick && !breedings.some((x) => x.parentA === a.id || x.parentB === a.id)).length >= 2) {
      breedBox = `<div class="breed hint compact"><span class="bigheart sm">♥</span><span>${store.breedPick.length === 1 ? t("insp.pickOneMore") : t("insp.breedHint")}</span></div>`;
    }
    const bl = breedings
      .map((br) => {
        const a = sim.state.animals[br.parentA];
        const c = sim.state.animals[br.parentB];
        const frac = (sim.state.tick - br.startTick) / (br.endTick - br.startTick);
        return `<div class="breeding">
          ${a ? spriteHTML(a.varietyId, 2) : ""}<span class="bh">♥</span>${c ? spriteHTML(c.varietyId, 2) : ""}
          <div class="bprog"><small>${esc(a?.name ?? "?")} × ${esc(c?.name ?? "?")}</small>${bar(frac, "love")}</div>
          <b class="bsecs">${t("insp.babyIn", { secs: secs(br.endTick - sim.state.tick, sim.tps) })}</b></div>`;
      })
      .join("");
    const used = sim.usedSlots(b.id), cap = sim.capacityOf(b);
    const stock = Object.values(b.buffer).reduce((x, c) => x + c, 0);
    return `<div class="encstats">
        <span class="es"><b class="num">${used}<small>/${cap}</small></b><small>${t("insp.places")}</small></span>
        <span class="es"><b class="num">${sim.ratePerMinute(b)}</b><small>${t("insp.perMin")}</small></span>
        <span class="es stock"><span class="es-items">${this.bufferList(b.buffer)}</span><small>${t("insp.buffer")} ${stock}/${sim.bufferCap(b)}</small></span>
        <button class="primary es-collect" data-act="collect" data-id="${b.id}" ${stock ? "" : "disabled"}>${uiIcon("collect", 1)} ${t("insp.collect")}</button>
      </div>
      ${bl ? `<div class="sub">${t("insp.inProgress")}</div>${bl}` : ""}
      ${breedBox}
      <div class="sub">${t("insp.animals")}</div><p class="muted small sub-hint">${t("insp.animalsHint")}</p>
      <ul class="animals agrid">${list || `<li class="muted">${t("insp.empty")}</li>`}</ul>`;
  }

  private animalInspector(a: AnimalInstance): string {
    const sim = this.sim;
    const v = sim.cat.variety(a.varietyId);
    const sp = sim.cat.speciesOf(a.varietyId);
    const adult = sim.isAdult(a);
    const st = TIER_STYLES[v.tier];
    const prod = sp.products
      .map((p) => `<span class="chip">${itemIcon(p.itemId, 1)} ${esc(sim.cat.item(p.itemId).name)} · ${fmtNum((60 / p.seconds) * p.qty * sim.effects.productionMult * (a.condition >= 1 ? 1 : 0.5), 1)}/min</span>`)
      .join(" ");
    const parents = a.parentIds?.map((id) => sim.ancestor(id)?.name ?? "?").map(esc).join(" × ");
    const lin = sim.cat.balance.lineage;
    const pure = a.lineage >= lin.pureFrom;
    const ownBonus = Math.round(Math.min(lin.maxBonus, lin.bonusPerGen * (a.lineage - 1)) * 100);
    const busy = sim.state.breedings.some((b) => b.parentA === a.id || b.parentB === a.id);
    const homes = Object.values(sim.state.buildings).filter((b) => b.id !== a.enclosureId && sim.def(b).kind === "enclosure" && sim.def(b).habitat === sp.habitat);
    const hasPlant = Object.values(sim.state.buildings).some((b) => sim.def(b).kind === "slaughter");
    const cd = a.breedCooldownUntil > sim.state.tick ? ` · ${t("insp.cooldown", { secs: secs(a.breedCooldownUntil - sim.state.tick, sim.tps) })}` : "";
    const here = a.enclosureId ? sim.def(sim.state.buildings[a.enclosureId]).name : t("insp.dock");
    const moving = store.moveAnimal === a.id;
    // destinations as big buttons: free room first, full ones greyed
    const dests = homes
      .map((b) => ({ b, used: sim.usedSlots(b.id), cap: sim.capacityOf(b) }))
      .sort((x, y) => (y.cap - y.used) - (x.cap - x.used))
      .map(({ b, used, cap }) => `<button class="dest${used >= cap ? " full" : ""}" data-act="moveTo" data-id="${a.id}" data-to="${b.id}" ${used >= cap ? "disabled" : ""}>
          <img class="bimg" alt="" src="assets/sprites/buildings/${b.type}.png"><span><b>${esc(sim.def(b).name)}</b><small>${used >= cap ? t("move.full") : t("move.free", { n: cap - used })} · ${used}/${cap}</small></span></button>`)
      .join("");
    const moveBox = moving
      ? `<div class="movebox"><div class="mb-title">↔ ${t("move.where")}</div>${dests || `<p class="muted small">${t("move.none", { habitat: t(`habitat.${sp.habitat}`) })}</p>`}
          <p class="muted small">${t("move.tip")}</p><button class="small" data-act="moveMode" data-id="${a.id}">${t("move.cancel")}</button></div>`
      : "";
    return `<div class="head"><h3>${esc(a.name)}</h3><button class="x" data-act="${a.enclosureId ? "selectBuilding" : "deselect"}" data-id="${a.enclosureId ?? ""}" title="${t("insp.backTo", { place: esc(here) })}">✕</button></div>
      <div class="animalCard tier-${v.tier}">
        ${spriteHTML(a.varietyId, 5)}
        <div>
          <div class="vname">${esc(v.displayName)}</div>
          <div class="rarityLine">${rarityBadge(v, true)}</div>
          <div class="small">${esc(sp.commonName)}${sp.scientificName ? ` · <i>${esc(sp.scientificName)}</i>` : ""}</div>
          <div class="small ${v.isFictional ? "fict" : "real"}">${v.isFictional ? `⚗ ${t("insp.fictional")}` : `✓ ${t("insp.real")}`}</div>
        </div>
      </div>
      <div class="where">${uiIcon(a.enclosureId ? "parcel" : "dock", 1)} ${esc(here)}${busy ? ` · <span class="atag love">♥ ${t("insp.tagBreeding")}</span>` : ""}</div>
      <div class="actbar">
        <button class="${moving ? "on" : ""}" data-act="moveMode" data-id="${a.id}" ${busy ? `disabled title="${t("err.animalBusy")}"` : ""}><span class="ai">↔</span>${t("insp.moveShort")}</button>
        <button data-act="family" data-id="${a.id}"><span class="ai">🌳</span>${t("insp.familyShort")}</button>
        <button class="sell" data-act="sellAnimal" data-id="${a.id}" ${busy ? "disabled" : ""}><span class="ai">${uiIcon("coin", 1)}</span>${fmtNum(sim.animalSellPrice(a))}</button>
        ${hasPlant ? `<button class="danger" data-act="process" data-id="${a.id}" title="${t("insp.process", { qty: adult ? sp.meatYield : Math.max(1, Math.floor(sp.meatYield / 2)) })}"><span class="ai">🔪</span>${t("insp.processShort")}</button>` : ""}
      </div>
      ${moveBox}
      <div class="desc">${esc(v.description)}</div>
      <div class="kv"><span>${t("insp.rarity")}</span><span style="color:${st.color}">${st.symbol} ${t(st.labelKey)} ${starsHTML(v.tier, v.stars)} · ${t("insp.rank", { rank: v.rank })}</span></div>
      <div class="kv"><span>${t("insp.production")}</span><span>${adult ? prod : "—"}</span></div>
      <div class="kv"><span>État</span><span>${adult ? t("insp.age.adult") : t("insp.age.young", { secs: secs(a.adultAtTick - sim.state.tick, sim.tps) })} · ${a.condition >= 1 ? t("insp.condition.fed") : t("insp.condition.hungry")}${cd}</span></div>
      <div class="kv"><span>${t("insp.origin")}</span><span>${t(`origin.${a.origin}`)}${parents ? ` · ${t("insp.parents")} : ${parents}` : ""}</span></div>
      <div class="kv"><span>${t("insp.lineage")}</span><span>${t("insp.lineageGen", { n: a.lineage })}${pure ? ` <b class="pure-badge">✦ ${t("insp.pureLine")}</b>` : ""}${ownBonus ? `<br><small class="muted">${t("insp.lineageBonus", { pct: ownBonus })}</small>` : ""}</span></div>
      <div class="kv"><span>${t("insp.value")}</span><span>${fmtMoney(v.baseValue)}</span></div>
      <div class="row rename"><input value="${esc(a.name)}" maxlength="24" aria-label="${t("insp.rename")}"><button data-act="rename" data-id="${a.id}">${t("insp.rename")}</button></div>`;
  }

  // ───────────────────────────── panels ─────────────────────────────

  private renderPanel(force: boolean, keepFocus = false) {
    const el = this.el("panel");
    document.body.classList.toggle("panel-open", !!this.panel);
    if (!this.panel) {
      el.classList.add("hidden");
      return;
    }
    if (!force && (this.pointerDown || this.focusedIn("panel"))) return;
    if (!force && performance.now() - this.lastPanelRender < 450) return;
    this.lastPanelRender = performance.now();
    if (!force && (this.panel === "settings" || this.panel === "rarity" || this.panel === "build")) return;
    let html = "";
    switch (this.panel) {
      case "build": html = this.buildPanel(); break;
      case "market": html = this.marketPanel(); break;
      case "animals": html = this.animalsPanel(); break;
      case "research": html = this.researchPanel(); break;
      case "encyclopedia": html = this.encyclopediaPanel(); break;
      case "production": html = this.productionPanel(); break;
      case "settings": html = this.settingsPanel(); break;
      case "rarity": html = this.rarityPanel(); break;
      case "family": html = this.familyPanel(); break;
    }
    el.classList.remove("hidden");
    // a different panel or tab starts at the top (morph keeps the scroll of the old one otherwise)
    const view = `${this.panel}:${this.panel === "market" ? this.marketTab : this.panel === "animals" ? this.shopTab : this.panel === "family" ? this.familyOf : this.panel === "research" ? this.researchLane : ""}`;
    const changed = el.dataset.view !== view;
    el.dataset.panel = this.panel;
    el.dataset.view = view;
    morph(el, html);
    if (changed) {
      el.querySelector(".pbody")?.scrollTo(0, 0);
      el.querySelector(".rt-scroll")?.scrollTo(0, 0);
    }
    void keepFocus;
  }

  private moneyPill(): string {
    return `<span class="money-pill">${uiIcon("coin", 1)}<b class="num">${hudNum(this.sim.state.money)}</b></span>`;
  }

  private frame(title: string, body: string, head = ""): string {
    return `<div class="phead"><h2>${title}</h2>${head}<button class="x" data-act="closePanel" title="${t("close")} (Échap)">✕</button></div><div class="pbody">${body}</div>`;
  }

  private buildPanel(): string {
    const sim = this.sim;
    const cats: Record<string, string[]> = { enclosure: ["enclosure"], industry: ["machine", "storage", "slaughter"], logistics: ["collector", "conveyor", "shipping"] };
    const tabs = (["enclosure", "industry", "logistics"] as const)
      .map((c) => `<button class="${this.buildCat === c ? "on" : ""}" data-act="buildCat" data-id="${c}">${t(`build.cat.${c}`)}</button>`)
      .join("");
    const cards = [...sim.cat.buildings.values()]
      .filter((b) => cats[this.buildCat].includes(b.kind))
      .map((b) => {
        const unlocked = sim.isBuildingUnlocked(b.id);
        const img = b.kind === "conveyor" ? `<span class="bimg conv"></span>` : `<img class="bimg" src="assets/sprites/buildings/${b.id}.png" style="width:${Math.min(96, b.w * 16 * 2)}px">`;
        return `<button class="bcard ${unlocked ? "" : "locked"} ${sim.state.money < b.cost ? "poor" : ""}" ${unlocked ? `data-act="build" data-id="${b.id}"` : ""} title="${esc(b.description)}">
          ${img}<b>${esc(b.name)}</b><span class="bprice">${uiIcon("coin", 1)}<b class="num">${hudNum(b.cost)}</b><small>${b.w}×${b.h}</small></span>
          ${unlocked ? `<small>${esc(b.description)}</small>` : `<small class="lock">🔒 ${t("build.locked", { name: sim.cat.res(b.research!).name })}</small>`}
        </button>`;
      })
      .join("");
    return this.frame(t("tool.build"), `<div class="tabs">${tabs}</div><div class="bgrid">${cards}</div>`);
  }

  private marketPanel(): string {
    const sim = this.sim;
    const inv = sim.state.inventory;
    const s = sim.state;
    const items = [...sim.cat.items.values()];
    const trend = (id: string) => {
      const ref = sim.cat.item(id).refPrice;
      const pct = Math.round((sim.price(id) / ref - 1) * 100);
      return `<small class="${pct >= 0 ? "up" : "down"}">${pct >= 0 ? "▲ +" : "▼ "}${pct} %</small>`;
    };
    // goods in the warehouse: one big tile each, most valuable stock first
    const stocked = items.filter((it) => (inv[it.id] ?? 0) > 0).sort((a, b) => sim.quote(b.id, inv[b.id]) - sim.quote(a.id, inv[a.id]));
    const tiles = stocked
      .map((it) => {
        const have = inv[it.id];
        const m = s.market[it.id];
        const sat = Math.round(m.saturation * 100);
        return `<div class="tile item">
          <div class="tile-art">${itemIcon(it.id, 4)}<b class="tile-qty num">×${fmtNum(have)}</b>${it.category === "processed" ? `<span class="tile-tag" title="${t("market.processed")}">⚙</span>` : ""}</div>
          <div class="tile-body"><b class="tile-name">${esc(it.name)}</b>
            <span class="tile-price"><b class="num">${fmtNum(sim.price(it.id), 1)} ¢</b> ${trend(it.id)}</span>
            ${sparkline(m.history, it.refPrice, 140, 24)}
            <small class="muted">${t("market.refShort", { ref: it.refPrice })}${sat > 5 ? ` · ${t("market.sat", { sat })}` : ""}</small></div>
          <div class="tile-foot"><div class="sellrow"><button data-act="sell" data-item="${it.id}" data-qty="1">1</button><button data-act="sell" data-item="${it.id}" data-qty="10"${have < 10 ? " disabled" : ""}>10</button></div>
            <button class="primary price" data-act="sell" data-item="${it.id}" data-qty="${have}">${t("market.sellAllShort")} · ${uiIcon("coin", 1)} ${fmtNum(sim.quote(it.id, have))}</button></div>
        </div>`;
      })
      .join("");
    // everything else: a compact price board
    const board = items
      .filter((it) => !(inv[it.id] > 0))
      .map((it) => `<div class="pchip" title="${esc(it.name)}">${itemIcon(it.id, 2)}<span class="pn">${esc(it.name)}</span><b class="num">${fmtNum(sim.price(it.id), 1)}</b>${trend(it.id)}</div>`)
      .join("");
    const ready = s.orders.filter((o) => (inv[o.itemId] ?? 0) >= o.qty).length;
    const tabs = `<div class="tabs"><button class="${this.marketTab === "sell" ? "on" : ""}" data-act="marketTab" data-id="sell">${t("market.tabSell")}</button><button class="${this.marketTab === "orders" ? "on" : ""}" data-act="marketTab" data-id="orders">${t("market.tabOrders")}${s.orders.length ? ` (${ready}/${s.orders.length})` : ""}</button></div>`;
    const pill = `<span class="money-pill">${uiIcon("crate", 1)}<b class="num">${sim.inventoryUsed()}<small>/${sim.inventoryCapacity()}</small></b></span>`;
    if (this.marketTab === "orders") return this.frame(t("market.title"), tabs + this.ordersBody(), pill);
    return this.frame(
      t("market.title"),
      `${tabs}<p class="muted small">${t("market.explain")}</p>
      ${tiles ? `<div class="tgrid">${tiles}</div>` : `<p class="empty-note">${uiIcon("crate", 2)} ${t("market.emptyStock")}</p>`}
      <div class="sub">${t("market.board")}</div><div class="pboard">${board}</div>`,
      pill,
    );
  }

  private ordersBody(): string {
    const sim = this.sim;
    const s = sim.state;
    const bal = sim.cat.balance.orders;
    const lv = sim.reputationLevel();
    const done = s.stats.ordersDone;
    const inLevel = done - lv * bal.repPerLevel;
    const rep = `<div class="rep">${uiIcon("rarity", 2)}<div><b>${t("orders.rep", { level: lv, bonus: Math.round(lv * bal.repBonus * 100) })}</b><br>${
      lv >= bal.repMaxLevel ? `<small class="muted">${t("orders.repMax")}</small>` : `<small class="muted">${t("orders.repNext", { done: inLevel, need: bal.repPerLevel, next: lv + 1 })}</small> ${bar(inLevel / bal.repPerLevel, "grow")}`
    }</div></div>`;
    const day = Math.floor(s.tick / sim.ticksPerDay);
    if (s.orders.length === 0) return `${rep}<p class="muted">${t(day < bal.firstDay ? "orders.first" : "orders.none")}</p>`;
    const cards = s.orders.map((o) => {
      const it = sim.cat.item(o.itemId);
      const have = s.inventory[o.itemId] ?? 0;
      const ok = have >= o.qty;
      const left = o.expiresTick - s.tick;
      const urgent = left < sim.ticksPerDay;
      const market = sim.quote(o.itemId, o.qty);
      return `<div class="tile order${ok ? " ready" : ""}">
        <div class="tile-art">${itemIcon(o.itemId, 4)}<b class="tile-qty num">×${o.qty}</b><span class="tile-client">${esc(t(`order.client.${o.client}`))}</span></div>
        <div class="tile-body"><b class="tile-name">${t("orders.wants", { qty: o.qty, item: esc(it.name) })}</b>
          <div class="oc-have">${bar(have / o.qty, ok ? "grow" : "")}<small>${t("orders.have", { have: Math.min(have, o.qty), qty: o.qty })}</small></div>
          <small class="${urgent ? "warn" : "muted"}">⏱ ${t("orders.expires", { time: gameDuration(left, sim.ticksPerDay) })}</small>
          <div class="oc-reward"><span class="num">+${fmtNum(o.reward)} ¢</span><small class="muted">${t("orders.market", { money: fmtNum(market) })}</small></div></div>
        <div class="tile-foot"><button class="primary price${ok ? "" : " poor"}" data-act="deliverOrder" data-id="${o.id}"${ok ? "" : ` title="${t("err.orderMissing", { missing: o.qty - have })}"`}>${t("orders.deliver")}</button>
          <button class="link small" data-act="dismissOrder" data-id="${o.id}">${t("orders.dismiss")}</button></div>
      </div>`;
    }).join("");
    return `${rep}<p class="muted small">${t("orders.explain", { days: bal.durationDays })}</p><div class="tgrid orders">${cards}</div>`;
  }

  private animalCardHTML(varietyId: string, price: number | null, action: string, extra = ""): string {
    const v = this.sim.cat.variety(varietyId);
    const sp = this.sim.cat.sp(v.speciesId);
    const home = this.sim.findHome(varietyId);
    // game-shop tile: sprite on a rarity-lit pedestal, name, species, destination, big action at the bottom
    return `<div class="tile tier-${v.tier}">
      <div class="tile-art">${spriteHTML(varietyId, 5)}<span class="tile-rank">${rarityBadge(v)}</span>${v.isFictional ? `<span class="tile-tag" title="fictif">⚗</span>` : ""}</div>
      <div class="tile-body"><b class="tile-name">${esc(v.displayName)}</b><small class="muted">${esc(sp.commonName)} · ${t("insp.rank", { rank: v.rank })}</small>
      <small class="tile-home ${home ? "" : "warn"}">${uiIcon(home ? "parcel" : "crate", 1)} ${home ? esc(this.sim.def(home).name) : t("shop.dock")}</small></div>
      <div class="tile-foot">${price !== null ? action : ""}${extra}</div></div>`;
  }

  private animalsPanel(): string {
    const sim = this.sim;
    const tabs = (["coop", "merchant", "auction", "dock"] as const)
      .map((c) => `<button class="${this.shopTab === c ? "on" : ""}" data-act="shopTab" data-id="${c}">${t(`shop.${c}`)}${c === "dock" ? ` (${sim.dockAnimals().length}/${MAX_DOCK})` : ""}</button>`)
      .join("");
    let body = "";
    if (this.shopTab === "coop") {
      const card = (id: string) => {
        const price = sim.coopPrice(id);
        return this.animalCardHTML(id, price, `<button class="primary price ${sim.state.money < price ? "poor" : ""}" data-act="buyCoop" data-id="${id}">${uiIcon("coin", 1)} ${fmtNum(price)}</button>`);
      };
      const hab = this.coopHabitat;
      const catalog = sim.coopCatalog().filter((id) => !hab || sim.cat.speciesOf(id).habitat === hab);
      const habs = ["", "coop", "pen", "exotic", "lab"] as const;
      const chips = habs
        .map((h) => {
          const n = sim.coopCatalog().filter((id) => !h || sim.cat.speciesOf(id).habitat === h).length;
          return n || !h ? `<button class="chipbtn ${hab === h ? "on" : ""}" data-act="coopHab" data-id="${h}">${h ? t(`habitat.${h}`) : t("shop.all")} <small>${n}</small></button>` : "";
        })
        .join("");
      body = `<p class="muted small">${t("shop.coopInfo")}</p>
        <div class="tgrid">${sim.cat.balance.coop.stock.map(card).join("")}</div>
        <h4 class="shop-sec">${t("shop.catalog")} <small class="muted">${t("shop.catalogInfo")}</small></h4>
        <div class="chiprow">${chips}</div>
        ${catalog.length ? `<div class="tgrid">${catalog.map(card).join("")}</div>` : `<p class="muted">${t("shop.catalogEmpty")}</p>`}`;
    } else if (this.shopTab === "merchant") {
      const odds = sim.merchantTierOdds();
      const oddsTxt = RARITY_TIERS.filter((tr) => odds[tr] > 0).map((tr) => `<span class="tier-${tr}-text">${TIER_STYLES[tr].symbol} ${fmtPct(odds[tr])}</span>`).join(" · ");
      body = `<p class="muted small">${t("shop.merchantInfo", { secs: secs(sim.state.merchant.nextRefreshTick - sim.state.tick, sim.tps), odds: oddsTxt })}</p><div class="tgrid">` +
        sim.state.merchant.offers.map((o, i) =>
          this.animalCardHTML(o.varietyId, o.price, o.sold ? `<span class="tile-sold">${t("shop.sold")}</span>` : `<button class="primary price ${sim.state.money < o.price ? "poor" : ""}" data-act="buyOffer" data-i="${i}">${uiIcon("coin", 1)} ${fmtNum(o.price)}</button>`),
        ).join("") + `</div>`;
    } else if (this.shopTab === "auction") {
      const au = sim.state.auction;
      if (!sim.effects.auctions) body = `<p class="muted">${t("shop.auctionLocked")}</p>`;
      else if (!au) body = `<p class="muted">${t("shop.auctionNone", { secs: secs(sim.state.nextAuctionTick - sim.state.tick, sim.tps) })}</p>`;
      else {
        const min = sim.minNextBid();
        const hist = au.history.slice().reverse().map((h) => `<li>${h.who === "player" ? `<b>${t("shop.you")}</b>` : esc(h.who)} : ${fmtMoney(h.amount)}</li>`).join("");
        const leader = au.leader === "player" ? `<b class="up">${t("shop.you")}</b>` : esc(au.leader ?? "—");
        body = `<p class="muted small">${t("shop.auctionInfo")}</p><div class="auction-wrap">` +
          this.animalCardHTML(au.varietyId, au.currentBid, `<div class="auction"><div>${t("shop.currentBid")} : <b>${fmtMoney(au.currentBid)}</b></div><div>${t("shop.leader")} : ${leader}</div><div>${t("shop.timeLeft")} : <b>${secs(au.endTick - sim.state.tick, sim.tps)} s</b> · ${t("shop.bidders", { n: au.bidders.length })}</div>
            ${au.leader !== "player" ? `<button class="primary ${sim.state.money < min ? "poor" : ""}" data-act="bid" data-v="${min}">${t("shop.bid", { price: fmtNum(min) })}</button>` : ""}</div>`) +
          `<ul class="hist">${hist}</ul></div>`;
      }
    } else {
      const dock = sim.dockAnimals();
      body = `<p class="muted small">${t("shop.dockInfo")}</p>` +
        (dock.length
          ? `<div class="tgrid">` + dock.map((a) => {
              const sp = sim.cat.speciesOf(a.varietyId);
              const homes = Object.values(sim.state.buildings).filter((b) => sim.def(b).kind === "enclosure" && sim.def(b).habitat === sp.habitat);
              const opts = homes.map((b) => `<option value="${b.id}">${esc(sim.def(b).name)} (${sim.usedSlots(b.id)}/${sim.capacityOf(b)})</option>`).join("");
              return this.animalCardHTML(a.varietyId, 0, `<div class="move">${opts ? `<select>${opts}</select><button class="primary" data-act="placeDock" data-id="${a.id}">${t("shop.place")}</button>` : `<small class="warn">${t("err.wrongHabitat")}</small>`}<button data-act="sellAnimal" data-id="${a.id}">${t("insp.sell", { price: fmtNum(sim.animalSellPrice(a)) })}</button></div>`);
            }).join("") + `</div>`
          : `<p class="muted">${t("insp.empty")}</p>`);
    }
    return this.frame(t("shop.title"), `<div class="tabs">${tabs}</div>${body}`, this.moneyPill());
  }

  private researchPanel(): string {
    const sim = this.sim;
    const all = [...sim.cat.research.values()];
    const byId = new Map(all.map((r) => [r.id, r]));
    // depth = longest prerequisite chain → column of the tree
    const depthMemo = new Map<string, number>();
    const depth = (id: string): number => {
      if (depthMemo.has(id)) return depthMemo.get(id)!;
      const r = byId.get(id)!;
      const d = r.prerequisites.length ? 1 + Math.max(...r.prerequisites.map(depth)) : 0;
      depthMemo.set(id, d);
      return d;
    };
    // lay out each branch: a child takes the row of its first parent in the same branch when free
    const W = 196, H = 176, COL = W + 44, ROW = H + 14, HEAD = 34, LANE_GAP = 16, PAD = 10;
    const pos = new Map<string, { x: number; y: number }>();
    const lanes: { id: string; y: number; h: number; done: number; total: number }[] = [];
    let y = PAD;
    for (const lane of RESEARCH_BRANCHES) {
      if (this.researchLane && lane !== this.researchLane) continue;
      const nodes = all
        .filter((r) => (RESEARCH_BRANCH[r.id] ?? "logistics") === lane)
        .sort((a, b) => depth(a.id) - depth(b.id) || a.cost - b.cost);
      if (!nodes.length) continue;
      const taken = new Set<string>();
      const row = new Map<string, number>();
      for (const r of nodes) {
        const c = depth(r.id);
        const parent = r.prerequisites.find((p) => row.has(p));
        let rr = parent ? row.get(parent)! : 0;
        while (taken.has(`${c}:${rr}`)) rr++;
        taken.add(`${c}:${rr}`);
        row.set(r.id, rr);
      }
      const rows = Math.max(...row.values()) + 1;
      const d0 = this.researchLane ? Math.min(...nodes.map((r) => depth(r.id))) : 0;
      for (const r of nodes) pos.set(r.id, { x: PAD + (depth(r.id) - d0) * COL, y: y + HEAD + row.get(r.id)! * ROW });
      lanes.push({ id: lane, y, h: HEAD + rows * ROW - 14, done: nodes.filter((r) => sim.state.research.includes(r.id)).length, total: nodes.length });
      y += HEAD + rows * ROW - 14 + LANE_GAP;
    }
    const width = PAD * 2 + (Math.max(...[...pos.values()].map((p) => (p.x - PAD) / COL)) + 1) * COL - 44;
    const height = y - LANE_GAP + PAD;
    const stateOf = (id: string) => {
      const r = byId.get(id)!;
      if (sim.state.research.includes(id)) return "done";
      if (r.prerequisites.some((p) => !sim.state.research.includes(p))) return "locked";
      return sim.canResearch(id).ok ? "ready" : "poor";
    };
    // links: parent's right edge → child's left edge
    const links = all
      .flatMap((r) =>
        r.prerequisites.map((p) => {
          const a = pos.get(p), b = pos.get(r.id);
          if (!a || !b) return "";
          const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, mx = (x1 + x2) / 2;
          const st = sim.state.research.includes(r.id) ? "done" : sim.state.research.includes(p) ? "open" : "locked";
          return `<path class="rt-link ${st}" d="M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2 - 6} ${y2}"/><circle class="rt-dot ${st}" cx="${x2 - 4}" cy="${y2}" r="4"/>`;
        }),
      )
      .join("");
    const lanesHTML = lanes
      .map((l) => `<div class="rt-lane" style="top:${l.y}px;height:${l.h}px"><span class="rt-lane-name">${uiIcon(RESEARCH_BRANCH_ICON[l.id], 1)} ${t(`research.branch.${l.id}`)}</span><span class="rt-lane-count num">${l.done}/${l.total}</span></div>`)
      .join("");
    const nodes = all
      .filter((r) => pos.has(r.id))
      .map((r) => {
        const p = pos.get(r.id)!;
        const st = stateOf(r.id);
        const missing = r.prerequisites.filter((q) => !sim.state.research.includes(q));
        const foot =
          st === "done"
            ? `<span class="badge">✔ ${t("research.done")}</span>`
            : st === "locked"
              ? `<small class="warn">🔒 ${t("research.requires", { list: missing.map((q) => sim.cat.res(q).name).join(", ") })}</small>`
              : `<button class="price ${st === "ready" ? "primary" : "poor"}" data-act="research" data-id="${r.id}">${uiIcon("coin", 1)} ${fmtNum(r.cost)}</button>`;
        return `<div class="rt-node ${st}" style="left:${p.x}px;top:${p.y}px;width:${W}px;height:${H}px" title="${esc(r.description)}">
          <div class="rc-art">${this.researchArt(r)}${st === "done" ? `<span class="rc-check">✔</span>` : ""}</div>
          <b class="rt-name">${esc(r.name)}</b><p>${esc(r.description)}</p>${foot}</div>`;
      })
      .join("");
    const doneN = sim.state.research.length;
    return this.frame(
      t("research.title"),
      `<div class="chiprow rt-tabs">${["", ...RESEARCH_BRANCHES]
        .map((l) => {
          const ids = all.filter((r) => !l || (RESEARCH_BRANCH[r.id] ?? "logistics") === l);
          const done = ids.filter((r) => sim.state.research.includes(r.id)).length;
          const ready = ids.some((r) => stateOf(r.id) === "ready");
          return `<button class="chipbtn ${this.researchLane === l ? "on" : ""}" data-act="researchLane" data-id="${l}">${l ? `${uiIcon(RESEARCH_BRANCH_ICON[l], 1)} ${t(`research.branch.${l}`)}` : t("shop.all")} <small>${done}/${ids.length}</small>${ready ? `<i class="rt-ready" title="${t("research.readyHint")}"></i>` : ""}</button>`;
        })
        .join("")}</div>
       <p class="muted small rt-help">${t("research.treeHelp")}</p>
       <div class="rt-scroll"><div class="rtree" style="width:${width}px;height:${height}px">${lanesHTML}<svg class="rt-links" width="${width}" height="${height}">${links}</svg>${nodes}</div></div>`,
      `<span class="money-pill rt-progress">${uiIcon("research", 1)}<b class="num">${doneN}<small>/${all.length}</small></b></span>${this.moneyPill()}`,
    );
  }

  private familyPanel(): string {
    const sim = this.sim;
    const root = this.familyOf ? sim.ancestor(this.familyOf) : null;
    if (!root) return this.frame(t("family.titleEmpty"), `<p class="muted">${t("family.gone")}</p>`);
    const W = 196, NH = 58, SLOT = 64, GAP = 40, GENS = 4, HEADH = 24;
    const height = HEADH + SLOT * 2 ** (GENS - 1);
    const width = GENS * W + (GENS - 1) * GAP;
    type N = NonNullable<ReturnType<Sim["ancestor"]>>;
    const nodes: string[] = [];
    const links: string[] = [];
    const yOf = (g: number, i: number) => HEADH + (i + 0.5) * SLOT * 2 ** (GENS - 1 - g);
    const node = (n: N, g: number, i: number) => {
      const v = sim.cat.variety(n.varietyId);
      const x = g * (W + GAP), y = yOf(g, i) - NH / 2;
      const tags = [
        n.origin === "mutation" ? `<span class="ft mut">⚡ ${t("family.mutation")}</span>` : "",
        n.lineage >= sim.cat.balance.lineage.pureFrom ? `<span class="ft pure">✦ ${t("family.gen", { n: n.lineage })}</span>` : n.lineage > 1 ? `<span class="ft">${t("family.gen", { n: n.lineage })}</span>` : "",
        n.alive ? "" : `<span class="ft gone">${t("family.sold")}</span>`,
      ].join("");
      nodes.push(`<button class="fnode tier-${v.tier}${n.alive ? "" : " gone"}${g === 0 ? " root" : ""}" style="left:${x}px;top:${y}px;width:${W}px;height:${NH}px" data-act="family" data-id="${n.id}" title="${esc(v.displayName)}">
        <span class="fsprite">${spriteHTML(n.varietyId, 2)}</span>
        <span class="finfo"><b>${esc(n.name)}</b><small style="color:${TIER_STYLES[v.tier].color}">${TIER_STYLES[v.tier].symbol} ${esc(v.displayName)}</small><span class="ftags">${tags}</span></span></button>`);
    };
    const leaf = (label: string, g: number, i: number, from: { x: number; y: number }) => {
      const x = g * (W + GAP), y = yOf(g, i * 2 + 0.5) - 16;
      nodes.push(`<div class="fleaf" style="left:${x}px;top:${y}px;width:${W}px">${label}</div>`);
      links.push(`<path class="f-link leaf" d="M${from.x} ${from.y} H${x}"/>`);
    };
    const walk = (n: N, g: number, i: number) => {
      node(n, g, i);
      if (g >= GENS - 1) return;
      const from = { x: g * (W + GAP) + W, y: yOf(g, i) };
      if (!n.parentIds) {
        leaf(t("family.bought", { origin: t(`origin.${n.origin}`) }), g + 1, i, from);
        return;
      }
      n.parentIds.forEach((pid, k) => {
        const p = sim.ancestor(pid);
        const ci = i * 2 + k;
        const to = { x: (g + 1) * (W + GAP), y: yOf(g + 1, ci) };
        const mx = (from.x + to.x) / 2;
        const cls = n.origin === "mutation" ? "mut" : p && p.varietyId === n.varietyId ? "same" : "";
        links.push(`<path class="f-link ${cls}" d="M${from.x} ${from.y} C${mx} ${from.y} ${mx} ${to.y} ${to.x} ${to.y}"/>`);
        if (p) walk(p, g + 1, ci);
        else nodes.push(`<div class="fnode unknown" style="left:${to.x}px;top:${to.y - NH / 2}px;width:${W}px;height:${NH}px"><span class="finfo"><b>?</b><small class="muted">${t("family.forgotten")}</small></span></div>`);
      });
    };
    walk(root, 0, 0);
    const heads = Array.from({ length: GENS }, (_, g) => `<span class="fhead" style="left:${g * (W + GAP)}px;width:${W}px">${t(`family.col.${g}`)}</span>`).join("");
    const lin = sim.cat.balance.lineage;
    const bonus = Math.round(Math.min(lin.maxBonus, lin.bonusPerGen * (root.lineage - 1)) * 100);
    const v = sim.cat.variety(root.varietyId);
    const summary = root.lineage > 1
      ? t("family.summaryLine", { n: root.lineage, variety: esc(v.displayName) }) + (bonus ? " " + t("family.summaryBonus", { pct: bonus }) : "")
      : root.origin === "mutation" ? t("family.summaryMutation", { variety: esc(v.displayName) }) : root.parentIds ? t("family.summaryCross", { variety: esc(v.displayName) }) : t("family.summaryFounder");
    return this.frame(
      t("family.title", { name: esc(root.name) }),
      `<p class="fam-summary">${summary}</p><p class="muted small">${t("family.help", { gens: lin.keepGenerations, pure: lin.pureFrom })}</p>
       <div class="rt-scroll"><div class="ftree" style="width:${width}px;height:${height}px">${heads}<svg class="rt-links" width="${width}" height="${height}">${links.join("")}</svg>${nodes.join("")}</div></div>`,
      root.alive ? `<button data-act="selectAnimal" data-id="${root.id}">${t("family.select")}</button>` : "",
    );
  }

  /** picture for a research card: the building it unlocks, the animals it brings, or an effect icon */
  private researchArt(r: { effects: readonly { type: string; id?: string }[] }): string {
    const sim = this.sim;
    const buildings = r.effects.filter((e) => e.type === "unlockBuilding" && e.id).map((e) => e.id!);
    const species = r.effects.filter((e) => e.type === "unlockSpecies" && e.id).map((e) => e.id!);
    const parts: string[] = [];
    for (const id of buildings.slice(0, 2)) {
      if (id === "conveyor") parts.push(`<span class="bimg conv"></span>`);
      else {
        const b = sim.cat.building(id);
        parts.push(`<img class="bimg" alt="" src="assets/sprites/buildings/${id}.png" style="width:${Math.min(76, b.w * 16 * 2)}px">`);
      }
    }
    // the most common variety of each species stands in for it
    const animals = species.slice(0, buildings.length ? 2 : 4).map((sp) => sim.cat.varietiesByRank.find((v) => v.speciesId === sp && !v.secret)).filter(Boolean);
    for (const v of animals) parts.push(spriteHTML(v!.id, buildings.length || animals.length > 3 ? 3 : 4));
    // a building-specific bonus shows that building with a boost arrow
    for (const e of r.effects) if (e.type === "habitatProductionMult" && e.id) parts.push(`<img class="bimg" alt="" src="assets/sprites/buildings/${e.id}.png" style="width:${Math.min(76, sim.cat.building(e.id).w * 16 * 2)}px">`, uiIcon("boost", 3));
    if (!parts.length) {
      const icon: Record<string, string> = {
        storageBonus: "shelves", capacityBonus: "fence", mutationMult: "dna", breedTimeMult: "hourglass", productionMult: "boost", conveyorSpeedMult: "speed",
        merchantOffers: "gavel", unlockAuctions: "gavel", upkeepMult: "medic", bufferBonus: "collect", growTimeMult: "heart", breedCooldownMult: "heart",
        machineSpeedMult: "production", saleMult: "coin", orderSlots: "scroll", orderRewardMult: "scroll", shopPriceMult: "coin", animalSellMult: "animals",
      };
      const first = r.effects.map((e) => icon[e.type]).find(Boolean) ?? "research";
      const extra: Record<string, string> = { growTimeMult: "hourglass", breedCooldownMult: "hourglass", machineSpeedMult: "speed", animalSellMult: "coin", orderRewardMult: "coin", shopPriceMult: "market" };
      const second = r.effects.map((e) => icon[e.type]).filter(Boolean).find((x) => x !== first) ?? r.effects.map((e) => extra[e.type]).find(Boolean);
      parts.push(uiIcon(first, 4));
      if (second) parts.push(uiIcon(second, 3));
    }
    return parts.join("");
  }

  private encyclopediaPanel(): string {
    const sim = this.sim;
    const enc = sim.state.encyclopedia;
    const f = this.encFilter;
    const prog = sim.collectionProgress();
    let list = [...sim.cat.varieties.values()];
    if (f.species) list = list.filter((v) => v.speciesId === f.species);
    if (f.tier) list = list.filter((v) => v.tier === f.tier);
    if (f.found) list = list.filter((v) => enc[v.id]?.discovered);
    if (f.q) {
      const q = f.q.toLowerCase();
      list = list.filter((v) => enc[v.id]?.discovered && (v.displayName.toLowerCase().includes(q) || sim.cat.sp(v.speciesId).commonName.toLowerCase().includes(q)));
    }
    if (f.sort === "rankDesc") list.sort(byRarityDesc((v) => v));
    else if (f.sort === "rankAsc") list.sort(byRarityAsc((v) => v));
    else list.sort((a, b) => (enc[a.id]?.discovered ? a.displayName : "~").localeCompare(enc[b.id]?.discovered ? b.displayName : "~"));
    const rarest = sim.rarestOwned();
    const tierBars = RARITY_TIERS.map((tr) => {
      const p = prog.byTier[tr];
      return `<span class="tierprog tier-${tr}-text">${TIER_STYLES[tr].symbol} ${t(`tier.${tr}`)} ${p.found}/${p.total} ${bar(p.found / p.total, `t-${tr}`)}</span>`;
    }).join("");
    const card = (v: (typeof list)[number]) => {
        const e = enc[v.id];
        const found = !!e?.discovered;
        const hidden = !found && v.secret;
        const owned = found ? sim.ownedCount(v.id) : 0;
        return `<button class="ecard tier-${v.tier} ${found ? "" : "unknown"} ${this.encDetail === v.id ? "sel" : ""}" data-act="encDetail" data-id="${v.id}">
          ${hidden ? `<span class="sprite qmark">?</span>` : spriteHTML(v.id, 3, { silhouette: !found })}
          <b>${varietyName(v, found)}</b>
          <small>${hidden ? "—" : esc(sim.cat.sp(v.speciesId).commonName)}</small>
          ${rarityBadge(v)}
          ${found ? `<small class="muted">×${owned}${e.mutationDiscovered ? " · 🧬" : ""}</small>` : ""}
        </button>`;
    };
    let grid: string;
    if (f.sort === "species") {
      // album pages: one shelf per species, its varieties from common to rare
      const groups = new Map<string, typeof list>();
      for (const v of list.sort(byRarityAsc((v) => v))) {
        if (!groups.has(v.speciesId)) groups.set(v.speciesId, []);
        groups.get(v.speciesId)!.push(v);
      }
      const order = [...sim.cat.species.keys()];
      const ids = [...groups.keys()].sort((a, b) => {
        const fa = groups.get(a)!.some((v) => enc[v.id]?.discovered) ? 0 : 1;
        const fb = groups.get(b)!.some((v) => enc[v.id]?.discovered) ? 0 : 1;
        return fa - fb || order.indexOf(a) - order.indexOf(b);
      });
      grid = ids
        .map((sid) => {
          const vs = groups.get(sid)!;
          const all = [...sim.cat.varieties.values()].filter((v) => v.speciesId === sid);
          const got = all.filter((v) => enc[v.id]?.discovered).length;
          const sp = sim.cat.sp(sid);
          const first = all.find((v) => enc[v.id]?.discovered) ?? all[0];
          return `<section class="eshelf${got === all.length ? " done" : ""}">
            <header>${spriteHTML(first.id, 2, { silhouette: !got })}<b>${got ? esc(sp.commonName) : "???"}</b><span class="eshelf-n">${got}/${all.length}</span>${bar(got / all.length)}${got === all.length ? `<span class="eshelf-ok">✓ ${t("enc.complete")}</span>` : ""}</header>
            <div class="egrid">${vs.map(card).join("")}</div></section>`;
        })
        .join("");
    } else grid = `<div class="egrid">${list.map(card).join("")}</div>`;
    const speciesOpts = [...sim.cat.species.values()].map((s) => `<option value="${s.id}" ${f.species === s.id ? "selected" : ""}>${esc(s.commonName)}</option>`).join("");
    const tierOpts = RARITY_TIERS.map((tr) => `<option value="${tr}" ${f.tier === tr ? "selected" : ""}>${TIER_STYLES[tr].symbol} ${t(`tier.${tr}`)}</option>`).join("");
    const sortBtn = (id: string, label: string) => `<button class="${f.sort === id ? "on" : ""}" data-act="encSort" data-id="${id}">${label}</button>`;
    const filters = `<div class="filters">
      <select data-change="encSpecies"><option value="">${t("enc.allSpecies")}</option>${speciesOpts}</select>
      <select data-change="encTier"><option value="">${t("enc.allTiers")}</option>${tierOpts}</select>
      <label><input type="checkbox" data-change="encFound" ${f.found ? "checked" : ""}> ${t("enc.onlyFound")}</label>
      <input data-input="encq" placeholder="${t("enc.search")}" value="${esc(f.q)}">
      ${sortBtn("species", t("enc.sortSpecies"))}${sortBtn("rankDesc", t("enc.sortRankDesc"))}${sortBtn("rankAsc", t("enc.sortRankAsc"))}${sortBtn("name", t("enc.sortName"))}
    </div>`;
    const summary = `<div class="encsum"><b>${t("enc.progress", { found: prog.found, total: prog.total })}</b> ${bar(prog.found / prog.total)} ${tierBars}
      <span>${t("enc.rarest")} : ${rarest ? `${esc(rarest.displayName)} ${rarityBadge(rarest, true)}` : t("enc.none")}</span></div>`;
    return this.frame(t("enc.title"), `${summary}${filters}<div class="encwrap"><div class="ealbum">${grid}</div>${this.encDetailHTML()}</div>`);
  }

  private encDetailHTML(): string {
    if (!this.encDetail) return "";
    const sim = this.sim;
    const v = sim.cat.variety(this.encDetail);
    const e = sim.state.encyclopedia[v.id];
    const found = !!e?.discovered;
    const sp = sim.cat.sp(v.speciesId);
    const st = TIER_STYLES[v.tier];
    // hints: show breeding pairs whose parents are both discovered
    const hints = v.mutationSources
      .filter((s) => sim.state.encyclopedia[s.a]?.discovered && sim.state.encyclopedia[s.b]?.discovered)
      .map((s) => `<li>${t("enc.hintText", { a: esc(sim.cat.variety(s.a).displayName), b: esc(sim.cat.variety(s.b).displayName) })} · ${fmtPct(s.chance)}</li>`)
      .join("");
    const routes = [v.merchant ? t("shop.merchant") : "", v.auction ? t("shop.auction") : "", v.mutationSources.length ? t("origin.mutation") : ""].filter(Boolean).join(" · ");
    if (!found && v.secret)
      return `<aside class="edetail"><h3>${t("enc.secret")}</h3><p>${rarityBadge(v, true)}</p><p class="muted">${t("enc.undiscovered")}</p>${hints ? `<div class="sub">${t("enc.hint")}</div><ul>${hints}</ul>` : ""}</aside>`;
    return `<aside class="edetail tier-${v.tier}">
      ${spriteHTML(v.id, 6, { silhouette: !found })}
      <h3>${found ? esc(v.displayName) : "???"}</h3>
      <p>${rarityBadge(v, true)}</p>
      <p style="color:${st.color}">${st.symbol} ${t(st.labelKey)} ${starsHTML(v.tier, v.stars)} — ${t("insp.rank", { rank: v.rank })}</p>
      <p class="small">${esc(sp.commonName)}${sp.scientificName ? ` · <i>${esc(sp.scientificName)}</i>` : ""} · ${v.isFictional ? `⚗ ${t("insp.fictional")}` : `✓ ${t("insp.real")}`}</p>
      ${found ? `<p>${esc(v.description)}</p>` : `<p class="muted">${t("enc.undiscovered")}</p>`}
      ${found ? `<p class="small">${t("enc.owned", { n: sim.ownedCount(v.id), max: e.highestOwnedCount })}${e.mutationDiscovered ? ` · 🧬 ${t("enc.mutation")}` : ""}</p><p class="small muted">${t("enc.sources")} : ${e.sources.map((s) => t(`origin.${s}`)).join(", ")}</p>` : ""}
      <p class="small muted">${t("insp.value")} : ${fmtMoney(v.baseValue)} · ${routes}</p>
      ${hints ? `<div class="sub">${t("enc.hint")}</div><ul>${hints}</ul>` : ""}
    </aside>`;
  }

  private productionPanel(): string {
    const sim = this.sim;
    const rates: Record<string, number> = {};
    for (const a of Object.values(sim.state.animals)) {
      if (!a.enclosureId || !sim.isAdult(a)) continue;
      for (const p of sim.cat.speciesOf(a.varietyId).products) rates[p.itemId] = (rates[p.itemId] ?? 0) + (60 / p.seconds) * p.qty * sim.effects.productionMult * (a.condition >= 1 ? 1 : 0.5);
    }
    const rateHtml = Object.entries(rates).map(([k, r]) => `<span class="chip">${itemIcon(k, 1)} ${esc(sim.cat.item(k).name)} ${fmtNum(r, 1)}/min</span>`).join(" ") || t("prod.none");
    const machines = Object.values(sim.state.buildings).filter((b) => ["machine", "collector", "shipping", "storage"].includes(sim.def(b).kind));
    const mrows = machines
      .map((b) => {
        const def = sim.def(b);
        const bad = ["outputFull", "blocked", "noOutput", "noEnclosure", "wrongInput", "noInput"].includes(b.status);
        const img = `<img class="bimg" src="assets/sprites/buildings/${def.id}.png" style="width:${Math.min(88, def.w * 16 * 2)}px">`;
        return `<button class="tile machine${bad ? " bad" : ""}" data-act="selectBuilding" data-id="${b.id}">
          <div class="tile-art">${img}<span class="tile-rate num">${sim.ratePerMinute(b)}/min</span></div>
          <div class="tile-body"><b class="tile-name">${esc(def.name)}</b><small class="muted">${b.recipeId ? esc(sim.cat.recipe(b.recipeId).name) : "—"}</small>
            <span>${this.statusLabel(b.status)}</span><div class="tile-buf">${this.bufferList(def.kind === "machine" ? b.input : b.buffer)}</div></div></button>`;
      })
      .join("");
    const convs = Object.values(sim.state.buildings).filter((b) => b.type === "conveyor");
    const moving = convs.filter((c) => c.item && c.status === "working").length;
    const blocked = convs.filter((c) => c.item && (c.status === "blocked" || c.status === "noOutput")).length;
    const bottlenecks = Object.values(sim.state.buildings)
      .filter((b) => {
        const k = sim.def(b).kind;
        if (k === "enclosure") return Object.values(b.buffer).reduce((a, c) => a + c, 0) >= sim.bufferCap(b);
        return ["outputFull", "blocked", "noOutput", "noEnclosure", "wrongInput"].includes(b.status) && (k !== "conveyor" || b.item);
      })
      .slice(0, 12)
      .map((b) => `<li><a data-act="selectBuilding" data-id="${b.id}">${esc(sim.def(b).name)} (${b.x},${b.y})</a> — ${sim.def(b).kind === "enclosure" ? t("status.outputFull") : t(`status.${b.status}`)}</li>`)
      .join("");
    const full = sim.inventoryFree() === 0 ? `<li class="warn">${t("err.inventoryFull")}</li>` : "";
    return this.frame(
      t("prod.title"),
      `<div class="sub">${t("prod.rates")}</div><div>${rateHtml}</div>
       <div class="sub">${t("prod.bottlenecks")}</div><ul class="bn">${full}${bottlenecks || (full ? "" : `<li class="muted">${t("prod.none")}</li>`)}</ul>
       <div class="sub">${t("prod.logistics")}</div><div>${t("prod.conveyors", { n: convs.length, moving, blocked })}</div>
       <div class="sub">${t("prod.machines")}</div>${mrows ? `<div class="tgrid">${mrows}</div>` : `<p class="muted">${t("prod.none")}</p>`}`,
    );
  }

  private settingsPanel(): string {
    const s = store.settings;
    return this.frame(
      t("set.title"),
      `<div class="settings">
        <label>${t("set.volume")} <input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-change="volume"></label>
        <label>${t("set.uiScale")} <select data-change="uiScale">${[0.85, 1, 1.15, 1.3].map((v) => `<option value="${v}" ${s.uiScale === v ? "selected" : ""}>${Math.round(v * 100)} %</option>`).join("")}</select></label>
        <label>${t("set.lang")} <select data-change="lang"><option value="fr" ${s.lang === "fr" ? "selected" : ""}>Français</option><option value="en" ${s.lang === "en" ? "selected" : ""}>English (partiel)</option></select></label>
        <label><input type="checkbox" data-change="motion" ${s.reducedMotion ? "checked" : ""}> ${t("set.motion")}</label>
        <label><input type="checkbox" data-change="grid" ${s.grid ? "checked" : ""}> ${t("set.grid")}</label>
        <label>${t("set.perf")} <select data-change="perf">${[100, 250, 400, 1000, 5000].map((v) => `<option value="${v}" ${s.maxAnimated === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <div class="row"><button class="primary" data-act="setSave">${t("set.save")}</button><button data-act="setLoad">${t("set.load")}</button></div>
        <div class="row"><button data-act="setExport">${t("set.export")}</button><button data-act="setImport">${t("set.import")}</button></div>
        <div class="row"><button class="danger" data-act="setReset">${t("set.reset")}</button></div>
        <div class="sub">${t("set.controls")}</div><p class="small">${t("set.controlsText")}</p>
      </div>`,
    );
  }

  private rarityPanel(): string {
    const sim = this.sim;
    const ladder = [];
    for (let rank = 20; rank >= 1; rank--) {
      const r = rarityFromRank(rank);
      const vs = sim.cat.varietiesByRank.filter((v) => v.rank === rank);
      const found = vs.filter((v) => sim.state.encyclopedia[v.id]?.discovered);
      // show discovered ones first as sprites, the rest as silhouettes (secrets stay hidden)
      const shown = [...found, ...vs.filter((v) => !found.includes(v) && !v.secret)].slice(0, 6);
      const minis = shown.map((v) => `<span title="${found.includes(v) ? esc(v.displayName) : "???"}">${spriteHTML(v.id, 2, { silhouette: !found.includes(v) })}</span>`).join("");
      ladder.push(`<div class="tile rank tier-${r.tier}"><div class="rk-head"><b class="rk num">${rank}</b>${rarityBadge({ ...r, rank })}</div>
        <div class="rk-minis">${minis || `<small class="muted">—</small>`}</div>
        <small class="muted">${t("rg.found", { n: found.length, total: vs.length })}</small></div>`);
    }
    const tiers = (RARITY_TIERS as readonly RarityTier[]).map((tr) => `<span class="tier-${tr}-text">${TIER_STYLES[tr].symbol} ${t(`tier.${tr}`)}</span>`).join(" &lt; ");
    return this.frame(
      t("rg.title"),
      `<p>${t("rg.text")}</p><p class="big">${tiers}</p>
       <p class="example">${rarityBadge({ tier: "red", stars: 5, rank: 10 }, true)} <b>&lt;</b> ${rarityBadge({ tier: "blue", stars: 1, rank: 11 }, true)}</p>
       <div class="tgrid ranks">${ladder.join("")}</div>`,
    );
  }
}
