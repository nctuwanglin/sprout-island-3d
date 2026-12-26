import { expect, test, type Page } from "@playwright/test";
import { GAMES } from "../../src/content/games";

const KEY = "sprout-island-3d:v1";
type Step = { dom?: string; x: number; y: number; drag?: { x: number; y: number }[] };
// 網址帶 ?e2e 時，網站會把 App 掛在 window.__sprout
declare const window: any;

async function open(page: Page, saved = true) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (saved) await page.addInitScript((key) => {
    localStorage.getItem(key) ?? localStorage.setItem(key, JSON.stringify({ version: 1, current: null, settings: { music: false, voice: false, restMinutes: 0 }, profiles: [{ id: "t", name: "測試", avatar: "koala", band: 0, stars: 70 }] }));
  }, KEY);
  await page.goto("/?e2e");
  await page.waitForFunction(() => !!window.__sprout, null, { timeout: 60_000 });
  return errors;
}

/** 依照遊戲提供的解答，用真正的點擊與拖曳玩到結束。 */
async function finish(page: Page, id: string, level: number) {
  await page.evaluate(([id, level]) => {
    const a = window.__sprout;
    a.closeSheet();
    a.engine.speed = 1;
    if (a.realRender) a.engine.renderer.render = a.realRender;
    a.play(id, level);
  }, [id, level] as const);
  await page.waitForTimeout(400);
  // 畫一次確認沒有錯誤，之後只跑遊戲邏輯並加速
  await page.evaluate(() => { const a = window.__sprout; a.realRender ??= a.engine.renderer.render; a.engine.renderer.render = () => {}; a.engine.speed = 8; });
  for (let i = 0; i < 900; i++) {
    const step: Step | "done" | null = await page.evaluate(() => (document.querySelector(".sheet.reward") ? "done" : window.__sprout.game.solution()[0] ?? null));
    if (step === "done") return;
    if (step?.dom) await page.click(`[data-id="${step.dom}"]`, { timeout: 3000 }).catch(() => {});
    else if (step?.drag) {
      const d = step.drag, end = d[d.length - 1];
      await page.mouse.move(d[0].x, d[0].y);
      await page.mouse.down();
      for (let k = 1; k < d.length; k += d.length > 10 ? 3 : 1) await page.mouse.move(d[k].x, d[k].y);
      await page.mouse.move(end.x, end.y);
      await page.mouse.up();
    } else if (step) {
      expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [step.x, step.y]), `${id} 的答案被蓋住或在畫面外`).toBe("stage");
      await page.mouse.click(step.x, step.y);
    }
    await page.waitForTimeout(40);
  }
  throw new Error(`${id} 第 ${level + 1} 級玩不完`);
}

for (const [i, level] of [0, 1, 2].entries()) for (const half of [0, 1]) test(`第 ${i + 1} 級遊戲可以玩完（${half + 1}/2）`, async ({ page }) => {
  const errors = await open(page);
  await page.click(".kid");
  for (const g of GAMES.filter((_, n) => n % 2 === half)) await test.step(g.title, () => finish(page, g.id, level));
  expect(errors).toEqual([]);
});

test("建立角色、玩完遊戲、重新整理後紀錄還在", async ({ page }) => {
  const errors = await open(page, false);
  await page.click(".kid.add");
  await page.fill("#kid-name", "小測");
  await page.click(".create .go");
  await page.evaluate(() => { window.__sprout.applySettings(); });
  await finish(page, "balloons", 0);
  await page.click(".sheet.reward .go");
  await expect(page.locator(".me")).toContainText("★ 3");
  await page.reload();
  await expect(page.locator(".kid").first()).toContainText("小測");
  await expect(page.locator(".kid").first()).toContainText("★ 3");
  expect(errors).toEqual([]);
});

test("花園放東西會保存，圖鑑可以翻頁", async ({ page }) => {
  await open(page);
  await page.click(".kid");
  await page.evaluate(() => window.__sprout.openGarden());
  await page.waitForTimeout(400);
  const c = await page.evaluate(() => window.__sprout.garden.screenOfCell(14));
  await page.mouse.click(c.x, c.y);
  await expect.poll(() => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).profiles[0].garden.length, KEY)).toBe(1);
  await page.evaluate(() => window.__sprout.openBook());
  const first = await page.locator(".wordcard .zh").innerText();
  await page.click("[aria-label=下一個]");
  await expect(page.locator(".wordcard .zh")).not.toHaveText(first);
});

test("家長頁需要長按和算式", async ({ page }) => {
  await open(page);
  await page.click(".parent");
  await page.locator(".hold").click();
  await expect(page.locator("#gate")).toHaveCount(0);
  await page.locator(".hold").click({ delay: 5000 });
  const [a, b] = (await page.locator(".sheet h2").innerText()).match(/\d+/g)!.map(Number);
  await page.fill("#gate", "1");
  await page.click(".sheet .go");
  await expect(page.locator("#gate")).toHaveValue("");
  await page.fill("#gate", String(a * b));
  await page.click(".sheet .go");
  await expect(page.locator(".sheet")).toContainText("家長頁");
});

test("在島上走路不會被樹或建築卡住", async ({ page }) => {
  await open(page);
  await page.click(".kid");
  const stuck = await page.evaluate(() => {
    const w = window.__sprout.world, step = w.update.bind(w), bad: string[] = [];
    // 停掉畫面，直接快轉走路
    w.update = () => {};
    let arrived = "";
    w.o.onPlace = (id: string) => { arrived = id; };
    const walk = () => { for (let t = 0; w.target && t < 20; t += 1 / 30) step(1 / 30, t); return !w.target; };
    for (const a of w.places) for (const b of w.places) {
      if (a === b) continue;
      w.walkTo(a.id);
      walk();
      w.walkTo(b.id);
      if (!walk() || arrived !== b.id) bad.push(`${a.id} 到 ${b.id}`);
    }
    // 點在每棵樹上，和每棵樹的正後方
    for (const s of w.solids) for (const k of [0, 2]) {
      w.goal = null;
      w.goTo(w.hero.position.clone().set(s.x, 0, s.z - k * s.r));
      if (!walk()) bad.push(`樹 ${s.x.toFixed(1)},${s.z.toFixed(1)}`);
      const p = w.hero.position;
      if (w.solids.some((q: { x: number; z: number; r: number }) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.5)) bad.push(`穿進樹裡 ${s.x.toFixed(1)}`);
    }
    return bad;
  });
  expect(stuck).toEqual([]);
});
