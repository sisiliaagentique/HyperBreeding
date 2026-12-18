/**
 * Phaser scene: renders the simulation state (never mutates it directly —
 * every change goes through Sim commands) and handles mouse/keyboard input
 * on the farm canvas.
 */
import Phaser from "phaser";
import type { Sim } from "../simulation/sim";
import { DIRS } from "../simulation/sim";
import type { BuildingInstance, Dir } from "../simulation/state";
import { store } from "../ui/store";
import { uiApi } from "../ui/api";
import { t } from "../i18n/i18n";
import { TIER_STYLES } from "../core/rarity";
import { hash2 } from "../core/rng";
import manifest from "../../public/assets/manifest.json";
import { itemIcon as itemIconHTML } from "../ui/widgets";

const T = 16;
const ZOOMS = [1, 2, 3, 4, 5];
const ENCLOSURE_AREA: Record<string, { top: number; bottom: number; side: number }> = {
  coop: { top: 22, bottom: 5, side: 9 },
  pen: { top: 16, bottom: 6, side: 10 },
  exotic: { top: 14, bottom: 6, side: 10 },
  lab: { top: 14, bottom: 12, side: 10 },
};

interface BuildingView {
  sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
  bubble?: Phaser.GameObjects.Container;
  bubbleItem?: string;
  status?: Phaser.GameObjects.Image;
  smoke?: Phaser.GameObjects.Particles.ParticleEmitter;
}

/** A breeding pair on the map: the two parents meet at a spot under a heart. */
interface LoveView {
  x: number;
  y: number;
  enclosureId: string;
  parents: [string, string];
  heart: Phaser.GameObjects.Image;
}

interface AnimalView {
  sprite: Phaser.GameObjects.Sprite;
  marker?: Phaser.GameObjects.Text;
  tx: number;
  ty: number;
  wait: number;
  enclosureId: string | null;
  frameT: number;
  hop: number;
}

export class FarmScene extends Phaser.Scene {
  sim!: Sim;
  private bviews = new Map<string, BuildingView>();
  private aviews = new Map<string, AnimalView>();
  /** pointer pressed on an animal: becomes a drag once the pointer moves */
  private animalPress: { id: string; hits: string[]; x: number; y: number; dragging: boolean } | null = null;
  private loves = new Map<string, LoveView>();
  /** where each parent stands while breeding: animalId → spot */
  private loveSpot = new Map<string, { x: number; y: number; left: boolean }>();
  /** last meeting point per enclosure, so the baby appears between its parents */
  private lastLove = new Map<string, { x: number; y: number }>();
  private loveGfx!: Phaser.GameObjects.Graphics;
  private treeViews: { x: number; y: number; img: Phaser.GameObjects.Image }[] = [];
  private itemPool: Phaser.GameObjects.Image[] = [];
  private parcelGfx!: Phaser.GameObjects.Graphics;
  private gridGfx!: Phaser.GameObjects.Graphics;
  private selGfx!: Phaser.GameObjects.Graphics;
  private ghost!: Phaser.GameObjects.Image;
  private parcelLabels: Phaser.GameObjects.Text[] = [];
  private zoomIdx = 2;
  private drag: { x: number; y: number; sx: number; sy: number; moved: boolean; button: number } | null = null;
  private convDrag: { lastX: number; lastY: number; lastId: string | null } | null = null;
  private parcelsDirty = true;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private animT = 0;
  private bubbleClicked = false;
  private fxStagger = 0;
  private shipAgg = new Map<string, { amount: number; timer: Phaser.Time.TimerEvent }>();
  /** exposed for the smoke test & perf overlay */
  stats = { fps: 0, visibleAnimals: 0, sprites: 0 };

  constructor() {
    super("farm");
  }

  init(data: { sim: Sim }) {
    this.sim = data.sim;
  }

  preload() {
    this.load.spritesheet("ground", "assets/tiles/ground.png", { frameWidth: T, frameHeight: T });
    this.load.spritesheet("decor", "assets/tiles/decor.png", { frameWidth: T, frameHeight: T });
    this.load.spritesheet("trees", "assets/tiles/trees.png", { frameWidth: manifest.tree.w, frameHeight: manifest.tree.h });
    this.load.spritesheet("animals", "assets/sprites/animals.png", { frameWidth: T, frameHeight: T });
    this.load.spritesheet("conveyor", "assets/sprites/conveyor.png", { frameWidth: T, frameHeight: T });
    this.load.spritesheet("items", "assets/ui/items.png", { frameWidth: T, frameHeight: T });
    for (const id of Object.keys(manifest.buildings)) this.load.image(`b_${id}`, `assets/sprites/buildings/${id}.png`);
  }

  create() {
    const sim = this.sim;
    const map = sim.map;
    this.makeRuntimeTextures();

    // ground + decor tilemaps (Phaser culls tile layers to the camera)
    const data: number[][] = [];
    const decor: number[][] = [];
    for (let y = 0; y < map.height; y++) {
      const row: number[] = [];
      const drow: number[] = [];
      for (let x = 0; x < map.width; x++) {
        const i = y * map.width + x;
        const h = hash2(x, y, sim.state.seed ^ 0x51ed);
        const variant = h < 0.55 ? 0 : h < 0.75 ? 3 : h < 0.9 ? 2 : 1; // variant 1 (cracks) stays rare
        row.push(map.ground[i] * 4 + variant);
        drow.push(map.decor[i] ? map.decor[i] : -1);
      }
      data.push(row);
      decor.push(drow);
    }
    const tm = this.make.tilemap({ data, tileWidth: T, tileHeight: T });
    tm.createLayer(0, tm.addTilesetImage("ground")!, 0, 0)!.setDepth(0);
    const dm = this.make.tilemap({ data: decor, tileWidth: T, tileHeight: T });
    dm.createLayer(0, dm.addTilesetImage("decor")!, 0, 0)!.setDepth(1);

    this.gridGfx = this.add.graphics().setDepth(2);
    this.parcelGfx = this.add.graphics().setDepth(60);
    this.selGfx = this.add.graphics().setDepth(150);
    this.loveGfx = this.add.graphics().setDepth(119);
    this.ghost = this.add.image(0, 0, "b_coop").setOrigin(0, 0).setDepth(200).setVisible(false).setAlpha(0.75);

    // trees: bottom-centre on their tile, sorted with buildings by their base row
    for (const tr of map.trees) {
      const img = this.add
        .image(tr.x * T + T / 2, tr.y * T + T + 2, "trees", tr.kind)
        .setOrigin(0.5, 1)
        .setDepth(10 + (tr.y + 0.9) * 0.01)
        .setFlipX(hash2(tr.x, tr.y, 99) < 0.5);
      this.treeViews.push({ x: tr.x, y: tr.y, img });
    }
    this.refreshTrees(false);

    for (const b of Object.values(sim.state.buildings)) this.addBuilding(b);
    sim.events.on("built", (b) => {
      this.addBuilding(b);
      this.onBuilt(b);
      this.refreshTrees(true);
    });
    sim.events.on("removed", (id) => {
      this.removeBuilding(id);
      this.refreshTrees(false);
    });
    sim.events.on("animalRemoved", (id) => this.removeAnimal(id));
    sim.events.on("parcel", (key) => {
      this.parcelsDirty = true;
      this.onParcel(key);
    });
    sim.events.on("collected", (e) => this.onCollected(e.buildingId, e.items));
    sim.events.on("earned", (e) => this.onEarned(e));
    sim.events.on("crafted", (e) => this.onCrafted(e.buildingId, e.items));
    sim.events.on("born", (e) => this.onBorn(e.animalId, e.mutation));
    store.events.on("tool", () => (this.parcelsDirty = true));
    store.events.on("settings", () => this.drawGrid());
    store.events.on("focus", ({ x, y }) => this.cameras.main.centerOn(x * T, y * T));

    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.width * T, map.height * T);
    cam.setZoom(ZOOMS[this.zoomIdx]);
    cam.setRoundPixels(true);
    const [spx, spy] = sim.cat.balance.map.startParcel;
    cam.centerOn((spx + 0.5) * map.parcelSize * T, (spy + 0.5) * map.parcelSize * T);
    cam.setBackgroundColor("#0d0c0b");

    this.setupInput();
    this.drawGrid();
  }

  // ───────────────────────────── textures ─────────────────────────────

  private makeRuntimeTextures() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    // bubble
    g.fillStyle(0x16130f, 1).fillRect(0, 0, 14, 14).fillStyle(0xe8e2d4, 1).fillRect(1, 1, 12, 12);
    g.fillStyle(0x16130f, 1).fillRect(5, 14, 4, 1).fillRect(6, 15, 2, 1);
    g.generateTexture("bubble", 14, 16);
    g.clear();
    // status: warning
    g.fillStyle(0x16130f, 1).fillRect(0, 0, 7, 9).fillStyle(0xb33a32, 1).fillRect(1, 1, 5, 7);
    g.fillStyle(0xffffff, 1).fillRect(3, 2, 1, 3).fillRect(3, 6, 1, 1);
    g.generateTexture("st_bad", 7, 9);
    g.clear();
    g.fillStyle(0x16130f, 1).fillRect(0, 0, 7, 9).fillStyle(0xd9a632, 1).fillRect(1, 1, 5, 7);
    g.fillStyle(0x16130f, 1).fillRect(2, 4, 1, 1).fillRect(4, 4, 1, 1);
    g.generateTexture("st_wait", 7, 9);
    g.clear();
    g.fillStyle(0x8a929b, 1).fillRect(0, 0, 3, 3);
    g.generateTexture("smoke", 3, 3);
    g.clear();
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 2, 2);
    g.generateTexture("spark", 2, 2);
    g.clear();
    g.fillStyle(0xffffff, 1).fillRect(1, 0, 1, 3).fillRect(0, 1, 3, 1);
    g.generateTexture("twinkle", 3, 3);
    g.clear();
    g.fillStyle(0x9a8c78, 1).fillRect(0, 0, 3, 3).fillStyle(0xc4b8a4, 1).fillRect(0, 0, 2, 2);
    g.generateTexture("dust", 3, 3);
    g.clear();
    // pixel heart 9×8 with ink outline
    const heart = ["..oo.oo..", ".ohhohho.", "ohwhhhhho", "ohhhhhhho", ".ohhhhho.", "..ohhho..", "...oho...", "....o...."];
    heart.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === ".") return;
        g.fillStyle(ch === "o" ? 0x16130f : ch === "w" ? 0xffffff : 0xff5c8a, 1).fillRect(x, y, 1, 1);
      }),
    );
    g.generateTexture("heart", 9, 8);
    g.destroy();
  }

  // ───────────────────────────── buildings ─────────────────────────────

  private addBuilding(b: BuildingInstance) {
    const def = this.sim.def(b);
    let sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
    if (def.kind === "conveyor") {
      sprite = this.add.sprite(b.x * T + T / 2, b.y * T + T / 2, "conveyor", 0).setAngle(b.dir * 90);
    } else {
      sprite = this.add.image(b.x * T, b.y * T, `b_${b.type}`).setOrigin(0, 0);
    }
    sprite.setDepth(def.kind === "conveyor" ? 5 : 10 + b.y * 0.01);
    const view: BuildingView = { sprite };
    if (["textile_mill", "slaughterhouse", "biogas"].includes(b.type)) {
      const sx = b.type === "biogas" ? b.x * T + 42 : b.x * T + 41.5;
      view.smoke = this.add
        .particles(sx, b.y * T + 1, "smoke", {
          lifespan: 2600,
          speedY: { min: -9, max: -5 },
          speedX: { min: 1, max: 4 },
          alpha: { start: 0.55, end: 0 },
          scale: { start: 1, end: 2.4 },
          frequency: 260,
          emitting: false,
        })
        .setDepth(140);
    }
    this.bviews.set(b.id, view);
    this.parcelsDirty = true;
  }

  private removeBuilding(id: string) {
    const v = this.bviews.get(id);
    if (!v) return;
    v.sprite.destroy();
    v.bubble?.destroy();
    v.status?.destroy();
    v.smoke?.destroy();
    this.bviews.delete(id);
    if (store.selection?.id === id) store.select(null);
  }

  private removeAnimal(id: string) {
    const v = this.aviews.get(id);
    if (!v) return;
    v.sprite.destroy();
    v.marker?.destroy();
    this.aviews.delete(id);
    if (store.selection?.id === id) store.select(null);
  }

  // ───────────────────────────── per-frame sync ─────────────────────────────

  override update(_time: number, delta: number) {
    const sim = this.sim;
    const cam = this.cameras.main;
    const view = cam.worldView;
    const margin = 32;
    const inView = (x: number, y: number) => x > view.x - margin && x < view.right + margin && y > view.y - margin && y < view.bottom + margin;
    this.animT += delta;
    this.fxStagger = 0;
    this.moveCameraKeys(delta);
    if (this.parcelsDirty) this.drawParcels();

    // buildings: bubbles, status, conveyor animation, smoke
    const convFrame = store.settings.reducedMotion ? 0 : Math.floor(this.animT / 120) % 4;
    for (const [id, v] of this.bviews) {
      const b = sim.state.buildings[id];
      if (!b) continue;
      const def = sim.def(b);
      const visible = inView(b.x * T, b.y * T) || inView((b.x + def.w) * T, (b.y + def.h) * T);
      v.sprite.setVisible(visible);
      if (def.kind === "conveyor") {
        (v.sprite as Phaser.GameObjects.Sprite).setAngle(b.dir * 90);
        if (visible) (v.sprite as Phaser.GameObjects.Sprite).setFrame(b.item && b.status === "working" ? convFrame : b.item ? 0 : convFrame);
      }
      if (v.smoke) v.smoke.emitting = b.status === "working" && !store.settings.reducedMotion;
      this.syncBubble(b, v, visible);
      this.syncStatus(b, v, visible);
    }

    this.loveGfx.clear();
    this.syncLoves(inView);

    // animals
    let animated = 0;
    const maxAnim = store.settings.maxAnimated;
    for (const a of Object.values(sim.state.animals)) {
      let v = this.aviews.get(a.id);
      if (a.enclosureId === null) {
        if (v) v.sprite.setVisible(false), v.marker?.setVisible(false);
        continue;
      }
      const enc = sim.state.buildings[a.enclosureId];
      if (!enc) continue;
      if (!v) v = this.createAnimalView(a.id, a.varietyId, enc);
      if (v.enclosureId !== a.enclosureId) {
        const p = this.randomPoint(enc);
        v.sprite.setPosition(p.x, p.y);
        v.tx = p.x;
        v.ty = p.y;
        v.enclosureId = a.enclosureId;
      }
      const visible = inView(v.sprite.x, v.sprite.y);
      v.sprite.setVisible(visible);
      v.marker?.setVisible(visible);
      if (!visible) continue;
      const adult = sim.isAdult(a);
      v.sprite.setScale(adult ? 1 : 0.7);
      const spot = this.loveSpot.get(a.id);
      if (spot) {
        // breeding: walk to the meeting point and face the partner
        v.tx = spot.x;
        v.ty = spot.y;
        v.wait = 0;
        if (Math.hypot(spot.x - v.sprite.x, spot.y - v.sprite.y) < 1) {
          v.sprite.setPosition(spot.x, spot.y).setFlipX(!spot.left);
          v.frameT += delta;
          const row = Math.floor(Number(v.sprite.frame.name) / 2);
          v.sprite.setFrame(row * 2 + (Math.floor(v.frameT / 420) % 2));
        } else this.stepAnimal(v, enc, delta, true);
      } else if (this.animalPress?.dragging && this.animalPress.id === a.id) {
        // carried by the pointer: position is set in pointermove
      } else if (store.selection?.kind === "animal" && store.selection.id === a.id) {
        // the selected animal stands still (easy to see, easy to click again), still breathing
        v.frameT += delta;
        const row = Math.floor(Number(v.sprite.frame.name) / 2);
        v.sprite.setFrame(row * 2 + (Math.floor(v.frameT / 420) % 2));
        v.tx = v.sprite.x;
        v.ty = v.sprite.y;
      } else if (animated < maxAnim && !store.settings.reducedMotion) {
        animated++;
        this.stepAnimal(v, enc, delta);
      }
      if (!adult) this.drawGrowth(v, a.varietyId, a.adultAtTick);
      if (v.hop > 0) {
        v.hop = Math.max(0, v.hop - delta);
        const k = v.hop / 360; // 1 → 0
        v.sprite.setOrigin(0.5, 1 + Math.sin(k * Math.PI) * 0.28);
      }
      v.sprite.setDepth(this.animalPress?.dragging && this.animalPress.id === a.id ? 400 : 20 + v.sprite.y * 0.01);
      if (v.marker) v.marker.setPosition(v.sprite.x, v.sprite.y - (adult ? 17 : 12)).setDepth(v.sprite.depth + 0.001);
    }
    this.stats.visibleAnimals = animated;
    this.drawLoveBars();

    this.drawConveyorItems(inView);
    this.updateGhost();
    this.drawSelection();
    this.stats.fps = Math.round(this.game.loop.actualFps);
    this.stats.sprites = this.children.length;
  }

  private createAnimalView(id: string, varietyId: string, enc: BuildingInstance): AnimalView {
    const row = (manifest.animals.rows as Record<string, number>)[varietyId] ?? 0;
    const p = this.randomPoint(enc);
    const sprite = this.add.sprite(p.x, p.y, "animals", row * 2).setOrigin(0.5, 1);
    const v = this.sim.cat.variety(varietyId);
    let marker: Phaser.GameObjects.Text | undefined;
    // only the really rare animals wear a marker: red ones are common enough to be noise on the map
    if (v.tier === "blue" || v.tier === "purple") {
      const st = TIER_STYLES[v.tier];
      marker = this.add
        .text(p.x, p.y - 17, st.symbol, { fontFamily: "monospace", fontSize: "8px", color: st.color, stroke: "#16130f", strokeThickness: 2 })
        .setOrigin(0.5, 1)
        .setResolution(4);
    }
    const view: AnimalView = { sprite, marker, tx: p.x, ty: p.y, wait: Math.random() * 2000, enclosureId: enc.id, frameT: Math.random() * 500, hop: 0 };
    this.aviews.set(id, view);
    return view;
  }

  private area(enc: BuildingInstance) {
    const def = this.sim.def(enc);
    const a = ENCLOSURE_AREA[enc.type] ?? { top: 14, bottom: 6, side: 10 };
    return { x0: enc.x * T + a.side, x1: (enc.x + def.w) * T - a.side, y0: enc.y * T + a.top, y1: (enc.y + def.h) * T - a.bottom };
  }

  private randomPoint(enc: BuildingInstance) {
    const r = this.area(enc);
    return { x: Math.round(r.x0 + Math.random() * (r.x1 - r.x0)), y: Math.round(r.y0 + Math.random() * (r.y1 - r.y0)) };
  }

  /** Trees are decoration: a building placed on one clears it (with a puff of leaves). */
  private refreshTrees(fx: boolean) {
    for (const tv of this.treeViews) {
      const covered = !!this.sim.buildingAt(tv.x, tv.y);
      if (covered && tv.img.visible && fx && this.motion) {
        this.burst(tv.x * T + T / 2, tv.y * T, [0x4f963c, 0x74b852, 0x7a4e2c], 14, { speed: 70, gravity: 120, life: 700 });
      }
      tv.img.setVisible(!covered);
    }
  }

  /** Create / remove a heart for every running breeding and assign meeting spots. */
  private syncLoves(inView: (x: number, y: number) => boolean) {
    const sim = this.sim;
    const live = new Set<string>();
    for (const br of sim.state.breedings) {
      live.add(br.id);
      let lv = this.loves.get(br.id);
      if (!lv) {
        const enc = sim.state.buildings[br.enclosureId];
        if (!enc) continue;
        const r = this.area(enc);
        const x = Phaser.Math.Clamp((r.x0 + r.x1) / 2 + (Math.random() - 0.5) * (r.x1 - r.x0) * 0.4, r.x0 + 8, r.x1 - 8);
        const y = Phaser.Math.Clamp((r.y0 + r.y1) / 2 + (Math.random() - 0.5) * (r.y1 - r.y0) * 0.4, r.y0 + 4, r.y1);
        const heart = this.add.image(x, y - 22, "heart").setDepth(119.5);
        lv = { x, y, heart, enclosureId: br.enclosureId, parents: [br.parentA, br.parentB] };
        this.loves.set(br.id, lv);
        this.loveSpot.set(br.parentA, { x: x - 6, y, left: true });
        this.loveSpot.set(br.parentB, { x: x + 6, y, left: false });
      }
      const vis = inView(lv.x, lv.y);
      lv.heart.setVisible(vis);
      if (vis) {
        const beat = store.settings.reducedMotion ? 1 : 1 + Math.max(0, Math.sin(this.animT / 140)) * 0.25;
        lv.heart.setScale(beat).setY(lv.y - 22 - (store.settings.reducedMotion ? 0 : Math.sin(this.animT / 400) * 1.5));
      }
    }
    for (const [id, lv] of this.loves) {
      if (live.has(id)) continue;
      // finished: remember where the pair stood, release the parents
      this.lastLove.set(lv.enclosureId, { x: lv.x, y: lv.y });
      lv.heart.destroy();
      this.loves.delete(id);
      for (const aid of lv.parents) this.loveSpot.delete(aid);
    }
  }

  /** Progress bar under each heart: pink fill = time until the baby arrives. */
  private drawLoveBars() {
    const sim = this.sim;
    const g = this.loveGfx;
    for (const br of sim.state.breedings) {
      const lv = this.loves.get(br.id);
      if (!lv || !lv.heart.visible) continue;
      const frac = Phaser.Math.Clamp((sim.state.tick - br.startTick) / Math.max(1, br.endTick - br.startTick), 0, 1);
      const w = 18;
      const x = Math.round(lv.x - w / 2);
      const y = Math.round(lv.y - 15);
      g.fillStyle(0x16130f, 1).fillRect(x - 1, y - 1, w + 2, 4);
      g.fillStyle(0x4a2030, 1).fillRect(x, y, w, 2);
      g.fillStyle(0xff7aa2, 1).fillRect(x, y, Math.round(w * frac), 2);
      g.fillStyle(0xffd0de, 1).fillRect(x, y, Math.round(w * frac), 1);
    }
  }

  /** Babies: a small growth bar under their feet until they are adults. */
  private drawGrowth(v: AnimalView, varietyId: string, adultAtTick: number) {
    const sim = this.sim;
    const total = Math.max(1, sim.growSeconds(sim.cat.speciesOf(varietyId).id) * sim.tps);
    const frac = Phaser.Math.Clamp(1 - (adultAtTick - sim.state.tick) / total, 0, 1);
    const g = this.loveGfx;
    const w = 10;
    const x = Math.round(v.sprite.x - w / 2);
    const y = Math.round(v.sprite.y + 1);
    g.fillStyle(0x16130f, 0.85).fillRect(x - 1, y - 1, w + 2, 3);
    g.fillStyle(0x8fe063, 1).fillRect(x, y, Math.max(1, Math.round(w * frac)), 1);
  }

  private stepAnimal(v: AnimalView, enc: BuildingInstance, delta: number, keepTarget = false) {
    v.frameT += delta;
    const frame = Math.floor(v.frameT / 280) % 2;
    const row = Math.floor(Number(v.sprite.frame.name) / 2);
    if (v.wait > 0) {
      v.wait -= delta;
      v.sprite.setFrame(row * 2 + frame);
      return;
    }
    const dx = v.tx - v.sprite.x;
    const dy = v.ty - v.sprite.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) {
      if (keepTarget) return;
      v.wait = 800 + Math.random() * 3500;
      const p = this.randomPoint(enc);
      v.tx = p.x;
      v.ty = p.y;
      return;
    }
    const sp = (delta / 1000) * 9;
    v.sprite.x += (dx / d) * Math.min(sp, d);
    v.sprite.y += (dy / d) * Math.min(sp, d);
    if (Math.abs(dx) > 0.5) v.sprite.setFlipX(dx < 0);
    v.sprite.setFrame(row * 2 + (Math.floor(v.frameT / 160) % 2));
  }

  private bufferTop(b: BuildingInstance): [string, number] | null {
    const kind = this.sim.def(b).kind;
    const buf = kind === "machine" ? b.output : kind === "enclosure" || kind === "collector" ? b.buffer : null;
    if (!buf) return null;
    let best: [string, number] | null = null;
    for (const [k, n] of Object.entries(buf)) if (n > 0 && (!best || n > best[1])) best = [k, n];
    return best;
  }

  private syncBubble(b: BuildingInstance, v: BuildingView, visible: boolean) {
    const top = this.bufferTop(b);
    const def = this.sim.def(b);
    const show = visible && top && (def.kind !== "machine" || top[1] > 0) && def.kind !== "collector";
    if (!show) {
      v.bubble?.setVisible(false);
      return;
    }
    const bx = (b.x + def.w / 2) * T;
    const by = b.y * T - 2 + Math.round(Math.sin(this.animT / 300) * (store.settings.reducedMotion ? 0 : 1));
    if (!v.bubble) {
      const bg = this.add.image(0, 0, "bubble").setOrigin(0.5, 1);
      const icon = this.add.image(0, -9, "items", 0).setScale(0.68);
      const txt = this.add.text(8, -4, "", { fontFamily: "monospace", fontSize: "7px", color: "#e8e2d4", stroke: "#16130f", strokeThickness: 2 }).setResolution(4);
      v.bubble = this.add.container(bx, by, [bg, icon, txt]).setDepth(120);
      bg.setInteractive({ useHandCursor: true });
      bg.on("pointerdown", (p: Phaser.Input.Pointer) => {
        if (p.button !== 0 || store.tool !== "select") return;
        this.bubbleClicked = true;
        const r = this.sim.collect(b.id);
        if (!r.ok) uiApi.error(r.error, r.params);
      });
    }
    v.bubble.setVisible(true).setPosition(bx, by);
    if (v.bubbleItem !== top![0]) {
      (v.bubble.list[1] as Phaser.GameObjects.Image).setFrame((manifest.items as Record<string, number>)[top![0]] ?? 0);
      v.bubbleItem = top![0];
    }
    (v.bubble.list[2] as Phaser.GameObjects.Text).setText(String(Object.values(def.kind === "machine" ? b.output : b.buffer).reduce((a, c) => a + c, 0)));
  }

  private syncStatus(b: BuildingInstance, v: BuildingView, visible: boolean) {
    const def = this.sim.def(b);
    const bad = ["outputFull", "blocked", "noEnclosure", "noOutput", "wrongInput"].includes(b.status);
    const wait = def.kind === "machine" && (b.status === "waitingInput" || b.status === "noRecipe") && Object.keys(b.input).length > 0;
    const encFull = def.kind === "enclosure" && Object.values(b.buffer).reduce((a, c) => a + c, 0) >= this.sim.bufferCap(b);
    const show = visible && (bad || wait || encFull) && def.kind !== "conveyor";
    if (!show) {
      v.status?.setVisible(false);
      return;
    }
    if (!v.status) v.status = this.add.image(0, 0, "st_bad").setOrigin(0, 0).setDepth(121);
    v.status.setTexture(bad || encFull ? "st_bad" : "st_wait").setPosition((b.x + def.w) * T - 8, b.y * T + 1).setVisible(true);
  }

  private drawConveyorItems(inView: (x: number, y: number) => boolean) {
    let used = 0;
    for (const b of Object.values(this.sim.state.buildings)) {
      if (!b.item || b.type !== "conveyor") continue;
      const cx = b.x * T + T / 2;
      const cy = b.y * T + T / 2;
      if (!inView(cx, cy)) continue;
      const [dx, dy] = DIRS[b.dir];
      const off = (b.item.progress - 0.5) * T;
      let img = this.itemPool[used];
      if (!img) {
        img = this.add.image(0, 0, "items", 0).setScale(0.62).setDepth(8);
        this.itemPool.push(img);
      }
      img.setVisible(true).setFrame((manifest.items as Record<string, number>)[b.item.itemId] ?? 0).setPosition(Math.round(cx + dx * off), Math.round(cy + dy * off));
      used++;
    }
    for (let i = used; i < this.itemPool.length; i++) this.itemPool[i].setVisible(false);
  }

  // ───────────────────────────── overlays ─────────────────────────────

  private drawGrid() {
    const g = this.gridGfx;
    g.clear();
    if (!store.settings.grid) return;
    g.lineStyle(1, 0x000000, 0.18);
    const m = this.sim.map;
    for (let x = 0; x <= m.width; x++) g.lineBetween(x * T, 0, x * T, m.height * T);
    for (let y = 0; y <= m.height; y++) g.lineBetween(0, y * T, m.width * T, y * T);
  }

  private drawParcels() {
    this.parcelsDirty = false;
    const g = this.parcelGfx;
    const sim = this.sim;
    const m = sim.map;
    const S = m.parcelSize * T;
    g.clear();
    for (const l of this.parcelLabels) l.destroy();
    this.parcelLabels = [];
    const parcelMode = store.tool === "parcel";
    for (let py = 0; py < m.parcelsY; py++) {
      for (let px = 0; px < m.parcelsX; px++) {
        if (sim.ownsParcel(px, py)) continue;
        const buyable = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => sim.ownsParcel(px + dx, py + dy));
        g.fillStyle(0x07090c, buyable && parcelMode ? 0.28 : 0.5).fillRect(px * S, py * S, S, S);
        if (buyable) {
          g.lineStyle(2, parcelMode ? 0xd9a632 : 0x8a7a40, parcelMode ? 0.9 : 0.5).strokeRect(px * S + 2, py * S + 2, S - 4, S - 4);
          const label = this.add
            .text(px * S + S / 2, py * S + S / 2, `À VENDRE\n${sim.parcelPrice(px, py).toLocaleString("fr-FR")} ¢`, {
              fontFamily: "monospace",
              fontSize: "10px",
              color: "#d9a632",
              align: "center",
              stroke: "#16130f",
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setResolution(4)
            .setDepth(61)
            .setAlpha(parcelMode ? 1 : 0.55);
          this.parcelLabels.push(label);
        }
      }
    }
  }

  /** animals whose sprite covers a world point, topmost first */
  private animalsAt(wx: number, wy: number): string[] {
    const hits: { id: string; depth: number }[] = [];
    for (const [id, v] of this.aviews) {
      const sp = v.sprite;
      if (!sp.visible) continue;
      const half = 8 * sp.scaleX + 2;
      const h = 16 * sp.scaleY + 2;
      if (wx >= sp.x - half && wx <= sp.x + half && wy <= sp.y + 2 && wy >= sp.y - h) hits.push({ id, depth: sp.depth });
    }
    return hits.sort((a, b) => b.depth - a.depth).map((h) => h.id);
  }

  /** enclosures an animal could go to: room left (green) or full (red) */
  private drawDestinations(g: Phaser.GameObjects.Graphics, animalId: string, hoverTile: { x: number; y: number } | null) {
    const sim = this.sim;
    const a = sim.state.animals[animalId];
    if (!a) return;
    const habitat = sim.cat.speciesOf(a.varietyId).habitat;
    const over = hoverTile ? sim.buildingAt(hoverTile.x, hoverTile.y) : null;
    for (const b of Object.values(sim.state.buildings)) {
      const d = sim.def(b);
      if (d.kind !== "enclosure" || d.habitat !== habitat || b.id === a.enclosureId) continue;
      const room = sim.usedSlots(b.id) < sim.capacityOf(b);
      const hot = over?.id === b.id;
      const pulse = 0.5 + 0.5 * Math.sin(this.animT / 220);
      g.fillStyle(room ? 0x7dff5a : 0xff5a5a, (hot ? 0.32 : 0.12 + 0.08 * pulse)).fillRect(b.x * T, b.y * T, d.w * T, d.h * T);
      g.lineStyle(hot ? 2 : 1, room ? 0x7dff5a : 0xff5a5a, 1).strokeRect(b.x * T - 1, b.y * T - 1, d.w * T + 2, d.h * T + 2);
    }
  }

  private drawSelection() {
    const g = this.selGfx;
    g.clear();
    const sel = store.selection;
    const sim = this.sim;
    if (sel?.kind === "building") {
      const b = sim.state.buildings[sel.id];
      if (b) {
        const d = sim.def(b);
        g.lineStyle(1, 0xd9a632, 1).strokeRect(b.x * T - 1, b.y * T - 1, d.w * T + 2, d.h * T + 2);
      }
    } else if (sel?.kind === "animal") {
      const v = this.aviews.get(sel.id);
      if (v && v.sprite.visible) {
        const a = sim.state.animals[sel.id];
        const col = a ? Phaser.Display.Color.HexStringToColor(TIER_STYLES[sim.cat.variety(a.varietyId).tier].color).color : 0xffffff;
        const w = 16 * v.sprite.scaleX;
        g.lineStyle(1, col, 1).strokeEllipse(v.sprite.x, v.sprite.y, w + 2, 6);
        // bouncing pointer above the selected animal
        const by = v.sprite.y - 16 * v.sprite.scaleY - 5 + Math.round(Math.sin(this.animT / 180) * 1.5);
        g.fillStyle(col, 1).fillTriangle(v.sprite.x - 3, by - 3, v.sprite.x + 3, by - 3, v.sprite.x, by + 1);
        g.lineStyle(1, 0x16130f, 1).strokeTriangle(v.sprite.x - 3, by - 3, v.sprite.x + 3, by - 3, v.sprite.x, by + 1);
      }
    }
    // hover: soft ring under the animal the cursor is on
    if (store.tool === "select" && store.hoverAnimal && store.hoverAnimal !== sel?.id && !this.animalPress?.dragging) {
      const v = this.aviews.get(store.hoverAnimal);
      if (v?.sprite.visible) g.lineStyle(1, 0xffffff, 0.8).strokeEllipse(v.sprite.x, v.sprite.y, 16 * v.sprite.scaleX + 2, 6);
    }
    const moving = this.animalPress?.dragging ? this.animalPress.id : store.moveAnimal;
    if (moving) this.drawDestinations(g, moving, store.hover);
    // hover highlight in demolish / parcel mode
    if (store.hover && store.tool === "demolish") {
      const b = sim.buildingAt(store.hover.x, store.hover.y);
      if (b) {
        const d = sim.def(b);
        g.fillStyle(0xb33a32, 0.35).fillRect(b.x * T, b.y * T, d.w * T, d.h * T);
      }
    }
    if (store.hover && store.tool === "parcel") {
      const S = sim.map.parcelSize;
      const px = Math.floor(store.hover.x / S);
      const py = Math.floor(store.hover.y / S);
      const can = sim.canBuyParcel(px, py);
      if (!sim.ownsParcel(px, py)) g.lineStyle(2, can.ok ? 0x7dff5a : 0xb33a32, 1).strokeRect(px * S * T, py * S * T, S * T, S * T);
    }
  }

  ghostInfo: { ok: boolean; error?: string; params?: Record<string, string | number>; cost?: number } | null = null;

  private updateGhost() {
    const sim = this.sim;
    if (store.tool !== "build" || !store.buildType || !store.hover) {
      this.ghost.setVisible(false);
      this.ghostInfo = null;
      return;
    }
    const def = sim.cat.building(store.buildType);
    const { x, y } = store.hover;
    if (def.kind === "conveyor") {
      this.ghost.setTexture("conveyor", 0).setOrigin(0.5).setPosition(x * T + T / 2, y * T + T / 2).setAngle(store.dir * 90);
    } else {
      this.ghost.setTexture(`b_${def.id}`).setOrigin(0, 0).setAngle(0).setPosition(x * T, y * T);
    }
    const r = sim.canPlace(def.id, x, y);
    this.ghost.setVisible(true).setTint(r.ok ? 0x9dff9d : 0xff7070);
    this.ghostInfo = r.ok ? { ok: true, cost: def.cost } : { ok: false, error: r.error, params: r.params, cost: def.cost };
  }

  // ───────────────────────────── input ─────────────────────────────

  private tileAt(p: Phaser.Input.Pointer) {
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    return { x: Math.floor(w.x / T), y: Math.floor(w.y / T), wx: w.x, wy: w.y };
  }

  private setupInput() {
    this.input.mouse?.disableContextMenu();
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys("W,A,S,D,Z,Q,UP,DOWN,LEFT,RIGHT") as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on("keydown-R", () => this.rotateTool());

    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (this.bubbleClicked) return;
      const cam = this.cameras.main;
      this.drag = { x: p.x, y: p.y, sx: cam.scrollX, sy: cam.scrollY, moved: false, button: p.button };
      if (p.button === 2 && store.tool === "build") {
        this.rotateTool();
        this.drag = null;
        return;
      }
      if (p.button === 0 && store.tool === "select" && !store.moveAnimal) {
        const w = this.tileAt(p);
        const hits = this.animalsAt(w.wx, w.wy);
        // the selected animal wins a drag when it is in the pile under the pointer
        const selId = store.selection?.kind === "animal" ? store.selection.id : null;
        if (hits.length) this.animalPress = { id: selId && hits.includes(selId) ? selId : hits[0], hits, x: p.x, y: p.y, dragging: false };
      }
      if (p.button === 0 && store.tool === "build" && store.buildType) {
        const tile = this.tileAt(p);
        this.tryBuild(tile.x, tile.y, store.dir);
        if (store.buildType === "conveyor") {
          const b = this.sim.buildingAt(tile.x, tile.y);
          this.convDrag = { lastX: tile.x, lastY: tile.y, lastId: b?.type === "conveyor" ? b.id : null };
        }
        this.drag = null;
      }
    });

    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      const tile = this.tileAt(p);
      store.hover = { x: tile.x, y: tile.y };
      const press = this.animalPress;
      if (press && p.isDown) {
        if (!press.dragging && Math.hypot(p.x - press.x, p.y - press.y) > 6 && !this.loveSpot.has(press.id) && !this.sim.state.breedings.some((b) => b.parentA === press.id || b.parentB === press.id)) {
          press.dragging = true;
          this.drag = null; // no camera pan while carrying an animal
          store.select({ kind: "animal", id: press.id });
          uiApi.sfx("click");
        }
        if (press.dragging) {
          this.aviews.get(press.id)?.sprite.setPosition(tile.wx, tile.wy + 6);
          this.game.canvas.style.cursor = "grabbing";
          return;
        }
      }
      if (store.tool === "select") {
        const hit = this.animalsAt(tile.wx, tile.wy)[0] ?? null;
        store.hoverAnimal = hit;
        const overBuilding = !!this.sim.buildingAt(tile.x, tile.y);
        this.game.canvas.style.cursor = store.moveAnimal ? (overBuilding ? "pointer" : "not-allowed") : hit ? "grab" : overBuilding ? "pointer" : "";
      } else store.hoverAnimal = null;
      if (this.convDrag && p.isDown && store.buildType === "conveyor") {
        const { lastX, lastY } = this.convDrag;
        if (tile.x !== lastX || tile.y !== lastY) {
          // step one tile at a time along the dominant axis
          const dx = Math.sign(tile.x - lastX);
          const dy = dx !== 0 ? 0 : Math.sign(tile.y - lastY);
          const dir = DIRS.findIndex(([a, b]) => a === dx && b === dy) as Dir;
          if (this.convDrag.lastId) {
            this.sim.setDir(this.convDrag.lastId, dir);
          }
          store.dir = dir;
          const nx = lastX + dx;
          const ny = lastY + dy;
          this.tryBuild(nx, ny, dir, true);
          const nb = this.sim.buildingAt(nx, ny);
          this.convDrag = { lastX: nx, lastY: ny, lastId: nb?.type === "conveyor" ? nb.id : null };
        }
        return;
      }
      if (this.drag && p.isDown) {
        const dx = p.x - this.drag.x;
        const dy = p.y - this.drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) this.drag.moved = true;
        if (this.drag.moved) {
          const cam = this.cameras.main;
          cam.scrollX = this.drag.sx - dx / cam.zoom;
          cam.scrollY = this.drag.sy - dy / cam.zoom;
        }
      }
    });

    this.input.on("pointerup", (p: Phaser.Input.Pointer) => {
      this.convDrag = null;
      if (this.bubbleClicked) {
        this.bubbleClicked = false;
        this.drag = null;
        return;
      }
      const press = this.animalPress;
      this.animalPress = null;
      if (press?.dragging) {
        this.drag = null;
        const tile = this.tileAt(p);
        this.dropAnimal(press.id, tile.x, tile.y, tile.wx, tile.wy + 6);
        return;
      }
      const d = this.drag;
      this.drag = null;
      if (!d || d.moved || d.button !== 0) return;
      const tile = this.tileAt(p);
      this.click(tile.x, tile.y, tile.wx, tile.wy, press?.hits);
    });

    this.input.on("wheel", (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      const cam = this.cameras.main;
      const before = cam.getWorldPoint(p.x, p.y);
      this.zoomIdx = Phaser.Math.Clamp(this.zoomIdx + (dy > 0 ? -1 : 1), 0, ZOOMS.length - 1);
      cam.setZoom(ZOOMS[this.zoomIdx]);
      cam.preRender();
      const after = cam.getWorldPoint(p.x, p.y);
      cam.scrollX += before.x - after.x;
      cam.scrollY += before.y - after.y;
    });
  }

  zoomBy(step: number) {
    this.zoomIdx = Phaser.Math.Clamp(this.zoomIdx + step, 0, ZOOMS.length - 1);
    this.cameras.main.setZoom(ZOOMS[this.zoomIdx]);
  }

  private rotateTool() {
    if (store.tool === "build") {
      store.dir = ((store.dir + 1) % 4) as Dir;
      return;
    }
    const sel = store.selection;
    if (sel?.kind === "building" && this.sim.state.buildings[sel.id]?.type === "conveyor") this.sim.rotate(sel.id);
  }

  private tryBuild(x: number, y: number, dir: Dir, silent = false) {
    const type = store.buildType!;
    const existing = this.sim.buildingAt(x, y);
    if (type === "conveyor" && existing?.type === "conveyor") {
      this.sim.setDir(existing.id, dir);
      return;
    }
    const r = this.sim.build(type, x, y, dir);
    if (r.ok) uiApi.sfx(type === "conveyor" ? "land" : "build");
    else if (!silent || r.error === "err.noMoney") uiApi.error(r.error, r.params);
  }

  /** drop a carried animal: into the enclosure under the pointer, or back where it was */
  private dropAnimal(id: string, x: number, y: number, wx: number, wy: number) {
    const sim = this.sim;
    const v = this.aviews.get(id);
    const a = sim.state.animals[id];
    this.game.canvas.style.cursor = "";
    if (!v || !a) return;
    const b = sim.buildingAt(x, y);
    const back = () => {
      const enc = a.enclosureId ? sim.state.buildings[a.enclosureId] : null;
      if (enc) {
        const r = this.area(enc);
        v.sprite.setPosition(Phaser.Math.Clamp(v.tx, r.x0, r.x1), Phaser.Math.Clamp(v.ty, r.y0, r.y1));
      }
    };
    if (!b || b.id === a.enclosureId) return back();
    const r = sim.moveAnimal(id, b.id);
    if (!r.ok) {
      uiApi.error(r.error, r.params);
      return back();
    }
    // land where it was dropped (inside the new pen)
    const area = this.area(b);
    const px = Phaser.Math.Clamp(wx, area.x0, area.x1);
    const py = Phaser.Math.Clamp(wy, area.y0, area.y1);
    v.sprite.setPosition(px, py);
    v.tx = px;
    v.ty = py;
    v.enclosureId = b.id;
    v.hop = 360;
    uiApi.sfx("land");
    const sp = this.toScreen(px, py - 18);
    uiApi.floatText(sp.x, sp.y, `→ ${sim.def(b).name}`, "info");
  }

  private click(x: number, y: number, wx: number, wy: number, pressHits?: string[]) {
    const sim = this.sim;
    if (store.moveAnimal) {
      const id = store.moveAnimal;
      const b = sim.buildingAt(x, y);
      store.setMoveAnimal(null);
      if (!b || sim.def(b).kind !== "enclosure") return;
      const v = this.aviews.get(id);
      this.dropAnimal(id, x, y, v ? (b.x + sim.def(b).w / 2) * T : wx, v ? (b.y + sim.def(b).h / 2) * T + 4 : wy);
      return;
    }
    if (store.tool === "demolish") {
      const b = sim.buildingAt(x, y);
      if (!b) return;
      const def = sim.def(b);
      uiApi.confirm(
        t("demolish.confirm", { name: def.name, refund: Math.floor(def.cost / 2) }),
        () => {
          const def2 = sim.def(b);
          const cx = (b.x + def2.w / 2) * T;
          const cy = (b.y + def2.h / 2) * T;
          const r = sim.demolish(b.id);
          if (!r.ok) uiApi.error(r.error, r.params);
          else {
            uiApi.sfx("demolish");
            this.dustBurst(cx, cy + def2.h * T * 0.3, def2.w * T, 26);
            const sp = this.toScreen(cx, cy);
            uiApi.floatText(sp.x, sp.y, `+${r.value} ¢`, "gain");
          }
        },
        true,
      );
      return;
    }
    if (store.tool === "parcel") {
      const S = sim.map.parcelSize;
      const px = Math.floor(x / S);
      const py = Math.floor(y / S);
      const can = sim.canBuyParcel(px, py);
      if (!can.ok) {
        uiApi.error(can.error, can.params);
        return;
      }
      uiApi.confirm(t("parcel.buy", { price: can.value.toLocaleString("fr-FR") }), () => {
        const r = sim.buyParcel(px, py);
        if (r.ok) {
          store.setTool("select");
        } else uiApi.error(r.error, r.params);
      });
      return;
    }
    if (store.tool !== "select") return;
    // animals first (they are drawn above buildings). Hits were taken when the button went down,
    // so an animal that walked a step meanwhile is still the one clicked. Clicking again on a pile
    // of animals cycles through them.
    const hits = pressHits?.length ? pressHits : this.animalsAt(wx, wy);
    let best: string | null = hits[0] ?? null;
    const cur = store.selection?.kind === "animal" ? hits.indexOf(store.selection.id) : -1;
    if (cur >= 0 && hits.length > 1) best = hits[(cur + 1) % hits.length];
    if (best) {
      store.select({ kind: "animal", id: best });
      uiApi.sfx("click");
      return;
    }
    const b = sim.buildingAt(x, y);
    store.select(b ? { kind: "building", id: b.id } : null);
    if (b) uiApi.sfx("click");
  }

  // ───────────────────────────── juice (feedback only) ─────────────────────────────

  private get motion() {
    return !store.settings.reducedMotion;
  }

  /** World coordinates → page (CSS pixel) coordinates. */
  toScreen(wx: number, wy: number) {
    const cam = this.cameras.main;
    const r = this.game.canvas.getBoundingClientRect();
    return { x: r.left + (wx - cam.worldView.x) * cam.zoom, y: r.top + (wy - cam.worldView.y) * cam.zoom };
  }

  private onScreen(wx: number, wy: number) {
    return this.cameras.main.worldView.contains(wx, wy);
  }

  private burst(x: number, y: number, tint: number[], n: number, opts: { speed?: number; gravity?: number; texture?: string; life?: number } = {}) {
    if (!this.motion) return;
    const em = this.add
      .particles(x, y, opts.texture ?? "spark", {
        speed: { min: (opts.speed ?? 60) * 0.4, max: opts.speed ?? 60 },
        angle: { min: 200, max: 340 },
        gravityY: opts.gravity ?? 160,
        lifespan: { min: (opts.life ?? 600) * 0.6, max: opts.life ?? 600 },
        scale: { start: 1, end: 0.2 },
        alpha: { start: 1, end: 0 },
        tint,
        emitting: false,
      })
      .setDepth(160);
    em.explode(n);
    this.time.delayedCall((opts.life ?? 600) + 100, () => em.destroy());
  }

  private ring(x: number, y: number, color: number, radius = 14) {
    if (!this.motion) return;
    const g = this.add.graphics().setDepth(159);
    const st = { r: 2, a: 1 };
    this.tweens.add({
      targets: st,
      r: radius,
      a: 0,
      duration: 320,
      ease: "Cubic.easeOut",
      onUpdate: () => g.clear().lineStyle(1.5, color, st.a).strokeCircle(x, y, st.r),
      onComplete: () => g.destroy(),
    });
  }

  private dustBurst(x: number, y: number, width: number, n: number) {
    if (!this.motion) return;
    const em = this.add
      .particles(x, y, "dust", {
        x: { min: -width / 2, max: width / 2 },
        speedX: { min: -30, max: 30 },
        speedY: { min: -26, max: -6 },
        gravityY: 40,
        lifespan: { min: 400, max: 900 },
        scale: { start: 1.2, end: 0.3 },
        alpha: { start: 0.9, end: 0 },
        emitting: false,
      })
      .setDepth(158);
    em.explode(n);
    this.time.delayedCall(1000, () => em.destroy());
  }

  private hopAnimals(enclosureId: string) {
    for (const v of this.aviews.values()) if (v.enclosureId === enclosureId && v.sprite.visible) v.hop = 360 + Math.random() * 60;
  }

  private onCollected(buildingId: string, items: Record<string, number>) {
    const b = this.sim.state.buildings[buildingId];
    const v = this.bviews.get(buildingId);
    if (!b) return;
    const def = this.sim.def(b);
    const bx = (b.x + def.w / 2) * T;
    const by = b.y * T - 10;
    if (!this.onScreen(bx, by + 10)) return;
    const delay = this.fxStagger++ * 0.075;
    const run = () => {
      uiApi.sfx("pop");
      // a ghost of the bubble pops while the real one hides (buffer is now empty)
      if (v?.bubble && this.motion) {
        const ghost = this.add.image(bx, by + 8, "bubble").setOrigin(0.5, 1).setDepth(161);
        this.tweens.add({ targets: ghost, scale: 1.7, alpha: 0, duration: 180, ease: "Quad.easeOut", onComplete: () => ghost.destroy() });
      }
      this.ring(bx, by, 0xfff2c0, 16);
      this.burst(bx, by, [0xffffff, 0xffe08a, 0xe9c34a], 12, { speed: 80 });
      if (def.kind === "enclosure") this.hopAnimals(b.id);
      const sp = this.toScreen(bx, by);
      const parts = Object.entries(items);
      uiApi.floatText(sp.x, sp.y - 6, parts.map(([it, n]) => `+${n} ${itemIconHTML(it, 1.5)}`).join(" "), "gain");
      for (const [it, n] of parts) uiApi.itemsToStock(it, n, sp.x, sp.y);
    };
    if (delay === 0) run();
    else this.time.delayedCall(delay * 1000, run);
  }

  private onEarned(e: { amount: number; source: string; buildingId?: string }) {
    if (e.source !== "ship" || !e.buildingId) return;
    // aggregate per dock so a busy belt shows one ticking number, not a flood
    const agg = this.shipAgg.get(e.buildingId);
    if (agg) {
      agg.amount += e.amount;
      return;
    }
    const entry = {
      amount: e.amount,
      timer: this.time.delayedCall(700, () => {
        this.shipAgg.delete(e.buildingId!);
        const b = this.sim.state.buildings[e.buildingId!];
        if (!b) return;
        const def = this.sim.def(b);
        const x = (b.x + def.w / 2) * T;
        const y = b.y * T + 4;
        if (!this.onScreen(x, y)) return;
        uiApi.sfx("ship");
        this.burst(x, y, [0xe9c34a, 0xfff2c0], 6, { speed: 50 });
        const sp = this.toScreen(x, y);
        uiApi.floatText(sp.x, sp.y, `+${entry.amount} ¢`, "gain");
        uiApi.coinsToMoney(entry.amount, sp.x, sp.y);
      }),
    };
    this.shipAgg.set(e.buildingId, entry);
  }

  private onCrafted(buildingId: string, _items: Record<string, number>) {
    const b = this.sim.state.buildings[buildingId];
    const v = this.bviews.get(buildingId);
    if (!b || !v) return;
    const def = this.sim.def(b);
    const x = (b.x + def.w / 2) * T;
    const y = (b.y + def.h / 2) * T;
    if (!this.onScreen(x, y)) return;
    uiApi.sfx("craft");
    this.burst(x, b.y * T + 4, [0xd9d4c8, 0x8a929b], 5, { speed: 30, gravity: -20, texture: "smoke", life: 700 });
    if (this.motion && v.sprite instanceof Phaser.GameObjects.Image) {
      // machine "thunk": a quick squash on the sprite
      const s = v.sprite;
      this.tweens.add({ targets: s, scaleY: 0.94, y: s.y + def.h * T * 0.06, duration: 70, yoyo: true, ease: "Quad.easeOut" });
    }
  }

  private onBuilt(b: BuildingInstance) {
    const def = this.sim.def(b);
    const v = this.bviews.get(b.id);
    if (!v || def.kind === "conveyor") return;
    const x = (b.x + def.w / 2) * T;
    const y = (b.y + def.h) * T;
    this.dustBurst(x, y - 2, def.w * T, 10 + def.w * 6);
    if (this.motion) {
      const s = v.sprite;
      const y0 = s.y;
      s.setY(y0 - 10).setAlpha(0.4);
      this.tweens.add({ targets: s, y: y0, alpha: 1, duration: 240, ease: "Bounce.easeOut" });
      this.cameras.main.shake(90, 0.0025);
    }
  }

  private onBorn(animalId: string, mutation: boolean) {
    const a = this.sim.state.animals[animalId];
    if (!a || !a.enclosureId) return;
    const enc = this.sim.state.buildings[a.enclosureId];
    if (!enc) return;
    const def = this.sim.def(enc);
    // the baby appears where its parents met (between them), not at a random spot
    const spot = this.lastLove.get(enc.id);
    const x = spot?.x ?? (enc.x + def.w / 2) * T;
    const y = spot?.y ?? (enc.y + def.h / 2) * T;
    if (!this.aviews.has(animalId)) {
      const view = this.createAnimalView(animalId, a.varietyId, enc);
      view.sprite.setPosition(x, y);
      view.tx = x;
      view.ty = y;
      view.wait = 1400;
      view.hop = 360;
    }
    if (!this.onScreen(x, y)) return;
    const v = this.sim.cat.variety(a.varietyId);
    const sp = this.toScreen(x, y - 34);
    const name = v.displayName.replace(/[<>&]/g, "");
    uiApi.floatText(sp.x, sp.y, mutation ? `${t("born.mutation")} ${name}` : `${t("born.baby")} ${name}`, `baby tier-${v.tier}`);
    const col = Phaser.Display.Color.HexStringToColor(TIER_STYLES[v.tier].color).color;
    if (mutation) {
      // the UI plays the fanfare + banner; the scene adds a big burst and a flash
      this.ring(x, y, col, 40);
      this.time.delayedCall(120, () => this.ring(x, y, 0xffffff, 28));
      this.burst(x, y, [col, 0xffffff], 40, { speed: 140, gravity: 60, texture: "twinkle", life: 1200 });
      if (this.motion) this.cameras.main.flash(180, 255, 255, 255, false);
    } else {
      uiApi.sfx("birth");
      this.burst(x, y, [0xff9db0, 0xffffff, col], 10, { speed: 50, gravity: -30, texture: "twinkle", life: 900 });
    }
    this.hopAnimals(enc.id);
  }

  private onParcel(key: string) {
    const [px, py] = key.split(",").map(Number);
    const S = this.sim.map.parcelSize * T;
    const x = px * S + S / 2;
    const y = py * S + S / 2;
    uiApi.sfx("research");
    if (!this.motion) return;
    const g = this.add.graphics().setDepth(61);
    const st = { a: 0.6 };
    this.tweens.add({
      targets: st,
      a: 0,
      duration: 900,
      onUpdate: () => g.clear().fillStyle(0xe9c34a, st.a * 0.35).fillRect(px * S, py * S, S, S).lineStyle(2, 0xe9c34a, st.a).strokeRect(px * S, py * S, S, S),
      onComplete: () => g.destroy(),
    });
    this.burst(x, y, [0xe9c34a, 0xffffff], 30, { speed: 120, gravity: 80, texture: "twinkle", life: 1000 });
  }

  private moveCameraKeys(delta: number) {
    const k = this.keys;
    if (!k) return;
    const active = document.activeElement;
    if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")) return;
    const cam = this.cameras.main;
    const sp = (delta / 1000) * 420 / cam.zoom;
    if (k.A.isDown || k.Q.isDown || k.LEFT.isDown) cam.scrollX -= sp;
    if (k.D.isDown || k.RIGHT.isDown) cam.scrollX += sp;
    if (k.W.isDown || k.Z.isDown || k.UP.isDown) cam.scrollY -= sp;
    if (k.S.isDown || k.DOWN.isDown) cam.scrollY += sp;
  }
}
