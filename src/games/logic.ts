import * as THREE from "three";
import { audio } from "../core/audio";
import { textPlane } from "../core/text";
import { LIFE, ROBOT_MAPS } from "../content/lessons";
import { wordOf } from "../content/words";
import { avatar, model } from "../models";
import { box, cached, cone, cyl, extrude, grp, sph } from "../models/kit";
import { Stage, type Step } from "./stage";
import { ease, sample, shuffle } from "./util";

export type Dir = "U" | "D" | "L" | "R";
const STEP: Record<Dir, [number, number]> = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
const GLYPH: Record<Dir, string> = { U: "↑", D: "↓", L: "←", R: "→" };

export function parseMap(map: string[]) {
  const cells = map.map((r) => [...r]);
  const find = (c: string) => { for (let y = 0; y < cells.length; y++) { const x = cells[y].indexOf(c); if (x >= 0) return { x, y }; } return null; };
  return { cells, w: Math.max(...map.map((r) => r.length)), h: map.length, start: find("S")!, goal: find("G")!, fruit: find("*") };
}
/** 最短路徑（要先拿果子的關卡會先繞過去）。 */
export function solveMap(map: string[]): Dir[] | null {
  const m = parseMap(map);
  const leg = (a: { x: number; y: number }, z: { x: number; y: number }): Dir[] | null => {
    const seen = new Set([`${a.x},${a.y}`]);
    const q: { x: number; y: number; path: Dir[] }[] = [{ ...a, path: [] }];
    while (q.length) {
      const c = q.shift()!;
      if (c.x === z.x && c.y === z.y) return c.path;
      for (const d of ["R", "D", "L", "U"] as Dir[]) {
        const x = c.x + STEP[d][0], y = c.y + STEP[d][1];
        const cell = m.cells[y]?.[x];
        if (!cell || cell === "#" || seen.has(`${x},${y}`)) continue;
        seen.add(`${x},${y}`);
        q.push({ x, y, path: [...c.path, d] });
      }
    }
    return null;
  };
  if (!m.fruit) return leg(m.start, m.goal);
  const a = leg(m.start, m.fruit), b = leg(m.fruit, m.goal);
  return a && b ? [...a, ...b] : null;
}

export class Robot extends Stage {
  rounds = 4;
  protected pitch = 0.85;
  private maps = sample(ROBOT_MAPS[this.ctx.level], 4).sort((a, b) => solveMap(a)!.length - solveMap(b)!.length);
  private queue: Dir[] = [];
  private running = false;
  private answer: Dir[] = [];
  private onGo: () => void = () => {};
  private readonly max = 12;

  private showQueue() {
    if (this.running) { this.ctx.hud.controls(null); return; }
    this.ctx.hud.strip(this.queue.map((d) => GLYPH[d]).join(" ") || "按箭頭排出路線");
    const add = (d: Dir) => () => { if (this.queue.length < this.max) { this.queue.push(d); audio.sfx.tap(); this.showQueue(); } };
    this.ctx.hud.controls([
      { label: "←", aria: "往左", id: "L", onClick: add("L") }, { label: "↑", aria: "往上", id: "U", onClick: add("U") }, { label: "↓", aria: "往下", id: "D", onClick: add("D") }, { label: "→", aria: "往右", id: "R", onClick: add("R") },
      { label: "⌫", aria: "刪掉最後一步", cls: "soft", id: "back", onClick: () => { this.queue.pop(); audio.sfx.tap(); this.showQueue(); } },
      { label: "出發", aria: "出發", cls: "go", id: "go", onClick: () => { if (this.queue.length) this.onGo(); } },
    ]);
  }

  async round(i: number) {
    const map = this.maps[i];
    const m = parseMap(map);
    this.answer = solveMap(map)!;
    this.hero.visible = this.guide.visible = false;
    const cell = 1.5;
    const at = (x: number, y: number, h = 0) => new THREE.Vector3((x - (m.w - 1) / 2) * cell, h, (y - (m.h - 1) / 2) * cell);
    this.fit(Math.max(m.w * cell, 4.6), m.h * cell * 0.85 + 0.8, 0.4);
    m.cells.forEach((row, y) => row.forEach((c, x) => {
      const t = cached((x + y) % 2 ? "tile-a" : "tile-b", () => box(1.4, 0.3, 1.4, (x + y) % 2 ? "#fff3dc" : "#e6d9fa", {}, 0.12));
      t.position.copy(at(x, y, 0));
      this.root.add(t);
      if (c === "#") { const s = model((x + y) % 2 ? "stone" : "tree", 1.15); s.position.copy(at(x, y, 0.15)); this.root.add(s); }
    }));
    const home = model("house", 1.35);
    home.position.copy(at(m.goal.x, m.goal.y, 0.15));
    this.root.add(home);
    const bot = avatar(this.ctx.profile.avatar, 1.35);
    this.root.add(bot);
    const fruit = m.fruit ? model("strawberry", 0.85) : null;
    if (fruit && m.fruit) { fruit.position.copy(at(m.fruit.x, m.fruit.y, 0.15)); this.root.add(fruit); }
    this.queue = [];
    void this.ask(m.fruit ? "先拿草莓，再回家" : "排出路線，帶小芽回家", m.fruit ? "先去拿草莓，再走回家。按箭頭排出路線，再按出發。" : "按箭頭，排出回家的路，再按出發。");
    let tries = 0;
    for (;;) {
      bot.position.copy(at(m.start.x, m.start.y, 0.15));
      bot.rotation.set(0, 0, 0);
      if (fruit) fruit.visible = true;
      this.running = false;
      this.showQueue();
      await new Promise<void>((r) => (this.onGo = r));
      this.running = true;
      this.showQueue();
      tries++;
      const result = await this.run(bot, m, at, fruit);
      if (result === "ok") break;
      const msg = { wall: "撞到了！改一改路線再試。", short: "還沒到家，再加幾步。", fruit: "還沒拿到草莓喔。" }[result];
      this.ctx.hud.toast(msg);
      audio.sfx.oops();
      void audio.say(msg);
      await this.tl.wait(1.2);
      if (tries === 2) this.footprints(m, at);
    }
    this.record(tries === 1, m.fruit ? "先後順序" : "排步驟");
    await this.cheer(home, 0.8, `到家了！一共走了${this.queue.length}步。`);
  }

  private footprints(m: ReturnType<typeof parseMap>, at: (x: number, y: number, h?: number) => THREE.Vector3) {
    let { x, y } = m.start;
    this.answer.forEach((d, k) => {
      const t = textPlane(GLYPH[d], { color: "#a07be0", height: 0.9 });
      t.rotation.x = -Math.PI / 2;
      t.position.copy(at(x, y, 0.18)).add(new THREE.Vector3(STEP[d][0] * 0.55, 0.004 * k, STEP[d][1] * 0.55));
      this.root.add(t);
      x += STEP[d][0]; y += STEP[d][1];
    });
  }

  private async run(bot: THREE.Object3D, m: ReturnType<typeof parseMap>, at: (x: number, y: number, h?: number) => THREE.Vector3, fruit: THREE.Object3D | null) {
    let { x, y } = m.start, got = !fruit;
    for (const d of this.queue) {
      const nx = x + STEP[d][0], ny = y + STEP[d][1];
      bot.rotation.y = { U: Math.PI, D: 0, L: -Math.PI / 2, R: Math.PI / 2 }[d];
      const c = m.cells[ny]?.[nx];
      if (!c || c === "#") {
        const from = bot.position.clone(), to = at(nx, ny, 0.15);
        await this.tl.tween(0.4, (k) => { bot.position.lerpVectors(from, to, Math.sin(k * Math.PI) * 0.3); }, ease.linear);
        return "wall" as const;
      }
      audio.sfx.hop();
      await this.move(bot, at(nx, ny, 0.15), 0.42, 0.5);
      x = nx; y = ny;
      if (c === "*" && fruit?.visible) { got = true; fruit.visible = false; audio.sfx.star(); this.burst(fruit, 0.4, 8); }
      if (c === "G" && got) return "ok" as const;
    }
    return got ? ("short" as const) : ("fruit" as const);
  }

  solution(): Step[] {
    if (this.running) return [];
    const k = this.queue.length;
    if (this.queue.some((d, j) => d !== this.answer[j])) return [{ dom: "back" }];
    return [{ dom: k < this.answer.length ? this.answer[k] : "go" }];
  }
}

const RAW: Record<string, { zh: string; build: () => THREE.Object3D; riddle: string }> = {
  circle: { zh: "圓形", riddle: "", build: () => cyl(0.7, 0.7, 0.2, "#ffc04d", { p: [0, 0.7, 0], r: [Math.PI / 2, 0, 0] }, 40) },
  triangle: { zh: "三角形", riddle: "", build: () => extrude([[-0.75, 0.05], [0.75, 0.05], [0, 1.35]], 0.14, "#ff8a7a") },
  square: { zh: "正方形", riddle: "", build: () => box(1.25, 1.25, 0.2, "#8fd06a", { p: [0, 0.65, 0] }, 0.05) },
  rectangle: { zh: "長方形", riddle: "", build: () => box(1.6, 0.85, 0.2, "#5bb7f0", { p: [0, 0.6, 0] }, 0.05) },
  sphere: { zh: "球體", riddle: "我沒有平平的面，往哪裡都能滾。我是誰？", build: () => sph(0.68, "#ff8a7a", { p: [0, 0.68, 0] }, 30) },
  cube: { zh: "正方體", riddle: "我有六個面，每個面都是正方形。我是誰？", build: () => grp([box(1.05, 1.05, 1.05, "#8fd06a", { p: [0, 0.6, 0] }, 0.04)], { r: [0, 0.6, 0] }) },
  cylinder: { zh: "圓柱體", riddle: "我上面下面都是一樣大的圓形，像罐頭。我是誰？", build: () => cyl(0.5, 0.5, 1.25, "#5bb7f0", { p: [0, 0.63, 0] }, 34) },
  cone: { zh: "圓錐體", riddle: "我的底是圓形，頭頂尖尖的，像冰淇淋甜筒。我是誰？", build: () => cone(0.62, 1.3, "#ffc04d", { p: [0, 0.65, 0] }, 34) },
};

/** 每答對一題，城堡就多一塊。 */
const CASTLE: (() => THREE.Object3D)[] = [
  () => grp([box(3.4, 1.4, 1.1, "#f3e3ff", { p: [0, 0.7, 0] }), box(0.8, 0.95, 1.14, "#8a63d2", { p: [0, 0.48, 0] }, 0.3), ...[-1.35, -0.8, 0.8, 1.35].map((x) => box(0.32, 0.3, 1.1, "#f3e3ff", { p: [x, 1.52, 0] }, 0.04))]),
  () => grp([-1, 1].map((s) => cyl(0.52, 0.56, 2.3, "#ffd9e6", { p: [s * 1.95, 1.15, 0.1] }, 24))),
  () => grp([-1, 1].map((s) => cone(0.72, 1.05, "#ff7d8e", { p: [s * 1.95, 2.82, 0.1] }, 24))),
  () => grp([box(1.5, 1.2, 0.95, "#fff3dc", { p: [0, 1.98, -0.05] }), cyl(0.27, 0.27, 1.0, "#5bb7f0", { p: [0, 2.05, 0], r: [Math.PI / 2, 0, 0] }, 24)]),
  () => grp([cone(1.12, 1.1, "#a07be0", { p: [0, 3.1, -0.05], r: [0, Math.PI / 4, 0] }, 4), cyl(0.03, 0.03, 0.7, "#8d8799", { p: [0, 3.85, -0.05] }, 8), extrude([[0, 0], [0.55, 0.17], [0, 0.35]], 0.04, "#ffcf3d", { p: [0, 3.85, -0.05] }, 0.01)]),
];

export class Castle extends Stage {
  private built = new THREE.Group();
  private order: string[] = [];
  protected async intro() {
    const lv = this.ctx.level;
    const set = lv === 0 ? ["circle", "triangle", "square", "rectangle"] : ["sphere", "cube", "cylinder", "cone"];
    const once = shuffle(set);
    this.order = [...once, sample(once.slice(0, 3), 1)[0]];
    this.scene.add(this.built);
  }
  async round(i: number) {
    const lv = this.ctx.level;
    const set = lv === 0 ? ["circle", "triangle", "square", "rectangle"] : ["sphere", "cube", "cylinder", "cone"];
    const target = this.order[i];
    const { pts, top } = this.layout(4, { gap: 2, base: 0.3, above: 4 });
    this.built.position.set(0, top + 0.15, -0.6);
    this.built.scale.setScalar(0.85);
    if (i === 0) { const hill = cached("castle-hill", () => cyl(2.9, 2.5, 0.3, "#a8d97a", { p: [0, -0.12, 0] }, 36)); hill.castShadow = false; this.built.add(hill); }
    const objs = shuffle(set).map((k, n) => {
      this.pad(pts[n], 0.82);
      const g = new THREE.Group();
      g.add(cached(`shape-${k}`, RAW[k].build));
      g.position.copy(pts[n]);
      this.root.add(g);
      this.popIn(g, n * 0.07);
      return { obj: g as THREE.Object3D, ok: k === target };
    });
    const s = RAW[target];
    if (lv === 2) void this.ask(s.riddle);
    else void this.ask(`蓋城堡，需要${s.zh}`, `我們要蓋城堡，請找出${s.zh}。`);
    await this.choose(objs, { skill: s.zh, hint: { circle: "圓形沒有尖尖的角。", triangle: "三角形有三個角。", square: "正方形四個邊一樣長。", rectangle: "長方形有兩個長邊、兩個短邊。", sphere: "像皮球一樣圓。", cube: "像骰子一樣方。", cylinder: "像罐頭一樣，站著很穩。", cone: "像甜筒，尖尖的。" }[target]! });
    const right = objs.find((o) => o.ok)!.obj;
    await this.move(right, new THREE.Vector3(0, top + 1.8, 0.2), 0.6, 0.8, 0.5);
    right.visible = false;
    const part = cached(`castle-${i}`, CASTLE[i]);
    this.built.add(part);
    this.popIn(part);
    audio.sfx.slot();
    await this.cheer(this.built, 2, `${s.zh}，答對了，城堡長高了！`);
  }
}

export class Memory extends Stage {
  rounds = 2;
  private left: { id: string; g: THREE.Group; up: boolean; done: boolean }[] = [];
  private open: { id: string; g: THREE.Group; up: boolean; done: boolean }[] = [];
  private busy = false;

  async round() {
    const lv = this.ctx.level, n = [3, 4, 6][lv];
    const keys = lv === 1 ? sample(LIFE, n).map((h) => h.key) : sample(["cat", "dog", "fish", "bird", "apple", "ball", "sun", "star", "tree", "book", "car", "hat", "egg", "cup", "moon", "bee"], n);
    const cards = shuffle(keys.flatMap((k) => [{ id: k, face: "pic" }, { id: k, face: lv === 0 ? "pic" : "word" }]));
    const cols = this.portrait ? (n === 3 ? 2 : n === 4 ? 2 : 3) : n === 6 ? 6 : n;
    const { pts } = this.layout(cards.length, { gap: 1.85, rowGap: 2.05, base: 0.3, maxCols: cols });
    this.open = [];
    this.left = cards.map((c, k) => {
      const g = new THREE.Group();
      const back = cached("card", () => grp([box(1.6, 1.8, 0.16, "#fffaf0", {}, 0.14), box(1.62, 1.82, 0.08, "#a07be0", { p: [0, 0, -0.06] }, 0.14), extrude([[0, 0.42], [0.42, 0], [0, -0.42], [-0.42, 0]], 0.03, "#ffcf3d", { p: [0, 0, -0.1] }, 0.02)]));
      g.add(back);
      if (c.face === "pic") { const m = model(c.id, 1.15); m.position.set(0, -0.58, 0.45); m.scale.z = 0.35; g.add(m); }
      else { const h = LIFE.find((x) => x.key === c.id); const t = textPlane(lv === 1 ? h!.char : c.id, { font: lv === 1 ? "kai" : "latin", height: 1.2, aspect: 1.2 }); t.position.set(0, 0, 0.12); g.add(t); }
      g.rotation.y = Math.PI;
      g.position.copy(pts[k]).add(new THREE.Vector3(0, 0.95, 0.3));
      this.root.add(g);
      this.popIn(g, k * 0.05);
      return { id: c.id, g, up: false, done: false };
    });
    void this.ask(lv === 0 ? "找出一樣的兩張" : lv === 1 ? "圖片配國字" : "圖片配英文", lv === 0 ? "翻開兩張牌，找出一樣的朋友。" : lv === 1 ? "翻開兩張牌，把圖片和國字配成一對。" : "翻開兩張牌，把圖片和英文配成一對。");
    let misses = 0;
    const seen = new Set<object>();
    await new Promise<void>((done) => {
      for (const c of this.left) this.addTap(c.g, async () => {
        if (this.busy || c.up || c.done) return;
        this.busy = true;
        audio.sfx.tap();
        await this.flip(c, true);
        this.open.push(c);
        if (this.open.length === 1) { this.speak(c.id); this.busy = false; return; }
        const [a, b] = this.open;
        this.open = [];
        if (a.id === b.id) {
          a.done = b.done = true;
          this.record(misses <= 1, wordOf(a.id).zh);
          misses = 0;
          audio.sfx.good();
          this.burst(a.g, 0, 8); this.burst(b.g, 0, 8);
          this.speak(a.id);
          void this.jump(a.g, 0, 0.3); void this.jump(b.g, 0, 0.3);
          await this.tl.wait(0.7);
          if (this.left.every((x) => x.done)) { done(); return; }
        } else {
          // 兩張都看過還翻錯才算失誤，第一次翻開是探索
          if (seen.has(a) && seen.has(b)) misses++;
          await this.tl.wait(0.9);
          await Promise.all([this.flip(a, false), this.flip(b, false)]);
        }
        seen.add(a); seen.add(b);
        this.busy = false;
      }, { cy: 0, r: 0.9 });
    });
    this.busy = false;
    this.clearTaps();
    await this.cheer(null, 0, "全部找到了，記性真好！");
  }
  private speak(id: string) {
    const w = wordOf(id);
    void audio.say(w.zh, ...(this.ctx.level === 2 ? [{ text: w.en, lang: "en" as const, clip: `word-${id}` }] : []));
  }
  private async flip(c: { g: THREE.Group; up: boolean }, up: boolean) {
    c.up = up;
    const from = c.g.rotation.y, to = up ? 0 : Math.PI;
    await this.tl.tween(0.32, (k) => { c.g.rotation.y = from + (to - from) * k; });
  }
  solution(): Step[] {
    if (this.busy) return [];
    const first = this.open[0];
    const c = first ? this.left.find((x) => x !== first && x.id === first.id) : this.left.find((x) => !x.done);
    return c ? [this.screenOf(c.g, 0)] : [];
  }
}
