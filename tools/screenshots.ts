/**
 * Automated screenshots + browser smoke test (Playwright, headless Chromium).
 * Starts its own Vite server, opens the staged ?showcase farm and a fresh
 * game, captures README images into screenshots/, and fails on any console
 * error or page exception.
 *
 *   npx playwright install chromium   # once
 *   npm run screenshots
 */
import { chromium, type Page } from "playwright";
import { createServer } from "vite";
import { mkdirSync } from "node:fs";

const OUT = "screenshots";
mkdirSync(OUT, { recursive: true });

const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: "error" });
await server.listen();
const base = "http://localhost:5199/";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors: string[] = [];

async function open(query: string): Promise<Page> {
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${query}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${query}: ${m.text()}`));
  await page.goto(base + query);
  await page.waitForFunction(() => (window as unknown as { hb?: { scene?: { stats: { fps: number } } } }).hb?.scene?.stats.fps !== undefined);
  await page.waitForTimeout(1500);
  return page;
}
const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`  ✓ ${OUT}/${name}.png`);
};
const panel = async (page: Page, id: string) => page.click(`#toolbar [data-act="panel"][data-id="${id}"]`);

try {
  // 1. fresh game: tutorial, starting coop
  let page = await open("?new&seed=7");
  await shot(page, "01-new-game");
  await page.close();

  // 2-8. staged showcase farm
  page = await open("?showcase");
  await page.evaluate(() => {
    const hb = (window as any).hb;
    hb.scene.cameras.main.setZoom(3);
    hb.scene.cameras.main.centerOn(57 * 16, 55 * 16);
  });
  await shot(page, "02-farm");
  await page.evaluate(() => {
    const cam = (window as any).hb.scene.cameras.main;
    cam.setZoom(3.3);
    cam.centerOn(73.5 * 16, 56.2 * 16);
  });
  await shot(page, "10-new-species");
  await page.evaluate(() => {
    const hb = (window as any).hb;
    const coop = Object.values(hb.sim.state.buildings).find((b: any) => b.type === "coop") as any;
    document.querySelector<HTMLElement>(`[data-id]`); // ensure UI exists
    hb.scene.cameras.main.setZoom(4);
    hb.scene.cameras.main.centerOn(52 * 16, 57 * 16);
    (window as any).hbSelect?.(coop.id);
  });
  await shot(page, "03-industry-line");
  await page.evaluate(() => (window as any).hb.scene.cameras.main.setZoom(3));
  await panel(page, "encyclopedia");
  await shot(page, "04-encyclopedia");
  await page.click('[data-act="encDetail"][data-id="poule_neon"]');
  await shot(page, "05-encyclopedia-detail");
  await panel(page, "rarity");
  await shot(page, "06-rarity-guide");
  await panel(page, "market");
  await shot(page, "07-market");
  // client orders: let a morning pass so the board fills, then give the stock for the first order
  await page.evaluate(() => {
    const hb = (window as any).hb;
    hb.sim.tick(hb.sim.ticksPerDay);
    const o = hb.sim.state.orders[0];
    if (o) hb.sim.state.inventory[o.itemId] = (hb.sim.state.inventory[o.itemId] ?? 0) + o.qty;
  });
  await page.click('[data-act="marketTab"][data-id="orders"]');
  await shot(page, "11-orders");
  await page.click('[data-act="marketTab"][data-id="sell"]');
  await panel(page, "production");
  await shot(page, "08-production");
  await panel(page, "research");
  await shot(page, "09-research");
  await page.close();

  // smoke: real interaction on a new game — build a pen through the UI
  page = await open("?new&seed=11");
  const before = await page.evaluate(() => Object.keys((window as any).hb.sim.state.buildings).length);
  await page.evaluate(() => ((window as any).hb.sim.state.money = 5000));
  await page.keyboard.press("b");
  await page.click('[data-act="build"][data-id="pen"]');
  const box = await page.evaluate(() => {
    const hb = (window as any).hb;
    const cam = hb.scene.cameras.main;
    const p = cam.getWorldPoint(0, 0);
    for (let y = 48; y < 64; y++) for (let x = 48; x < 64; x++) if (hb.sim.canPlace("pen", x, y).ok) {
      const sx = (x * 16 + 8 - p.x) * cam.zoom;
      const sy = (y * 16 + 8 - p.y) * cam.zoom;
      // skip spots hidden under HUD plates: the click must reach the canvas
      if (document.elementFromPoint(sx, sy)?.tagName === "CANVAS") return { x: sx, y: sy };
    }
    return null;
  });
  if (!box) throw new Error("smoke: no spot for a pen");
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => Object.keys((window as any).hb.sim.state.buildings).length);
  if (after !== before + 1) throw new Error(`smoke: building count ${before} → ${after}`);
  console.log(`  ✓ smoke: pen built through the UI (${before} → ${after} buildings)`);
  await page.close();
} finally {
  await browser.close();
  await server.close();
}

if (errors.length) {
  console.error("Console/page errors:\n" + errors.join("\n"));
  process.exit(1);
}
console.log("screenshots: OK, no console errors");
