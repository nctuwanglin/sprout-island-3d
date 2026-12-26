import * as THREE from "three";
import { audio } from "../core/audio";
import type { PointerInfo } from "../core/engine";
import { EGG_LAYERS, FLOAT_ITEMS, HABITATS, LEG_COUNT, LIVE_BIRTH, type Habitat } from "../content/lessons";
import { wordOf } from "../content/words";
import { model } from "../models";
import { box, cached, cyl, grp, sph } from "../models/kit";
import { glass, Stage, type Step } from "./stage";
import { ease, pick, pickSkillsFor, sample, shuffle } from "./util";

const diorama: Record<Habitat, () => THREE.Object3D> = {
  sea: () => grp([cyl(1.25, 1.15, 0.4, "#f3dc9b", { p: [0, 0.1, 0] }, 32), cyl(1.12, 1.12, 0.1, "#4fb3e8", { p: [0, 0.32, 0] }, 32), ...[[-0.6, -0.5], [0.7, -0.35]].map(([x, z]) => grp([sph(0.2, "#ff7d8e", { p: [0, 0.45, 0] }), sph(0.13, "#ff9eae", { p: [0.15, 0.65, 0] })], { p: [x, 0, z] })), ...[-0.3, 0.2].map((x) => box(0.5, 0.05, 0.08, "#c9ecff", { p: [x, 0.38, 0.6 + x * 0.3] }, 0.02))]),
  forest: () => grp([cyl(1.25, 1.15, 0.4, "#79b85a", { p: [0, 0.1, 0] }, 32), ...[[-0.75, -0.45, 1.25], [0, -0.75, 1.5], [0.78, -0.4, 1.2]].map(([x, z, s]) => grp([model("tree", s)], { p: [x, 0.3, z] })), grp([model("mushroom", 0.35)], { p: [0.85, 0.3, 0.4] })]),
  farm: () => grp([cyl(1.25, 1.15, 0.4, "#b9d96b", { p: [0, 0.1, 0] }, 32), box(1.0, 0.8, 0.6, "#e8574d", { p: [0, 0.7, -0.6] }), box(0.4, 0.5, 0.64, "#fffaf2", { p: [0, 0.55, -0.58] }), cyl(0.01, 0.72, 0.4, "#8c4a3a", { p: [0, 1.28, -0.6], r: [0, Math.PI / 4, 0] }, 4), ...[-0.9, -0.6, 0.6, 0.9].map((x) => box(0.09, 0.45, 0.09, "#fffaf2", { p: [x, 0.5, 0.35] }, 0.02)), ...[-0.75, 0.75].map((x) => box(0.5, 0.07, 0.05, "#fffaf2", { p: [x, 0.58, 0.35] }, 0.02))]),
};

export class Homes extends Stage {
  rounds = 6;
  private used: string[] = [];
  async round(i: number) {
    const lv = this.ctx.level;
    if (lv === 2) return i % 2 === 0 ? this.eggs() : this.legs();
    const homes: Habitat[] = lv === 0 ? shuffle(["sea", "farm"]) : ["sea", "forest", "farm"];
    const home = homes[(i + Math.floor(Math.random() * 2)) % homes.length];
    const pool = HABITATS[home].animals.filter((a) => !this.used.includes(a));
    const animal = pick(pool.length ? pool : [...HABITATS[home].animals]);
    this.used.push(animal);
    const { pts, top } = this.layout(homes.length, { gap: 2.75, rowGap: 2.2, base: 0.7, above: 2.4, maxCols: 3 });
    const w = wordOf(animal);
    const a = new THREE.Group();
    a.add(model(animal, 2));
    a.position.set(0, top + 0.2, 0.4);
    this.root.add(a);
    this.perch(a);
    this.popIn(a);
    const objs = homes.map((h, k) => {
      const d = cached(`dio-${h}`, diorama[h]);
      d.position.copy(pts[k]);
      this.root.add(d);
      const s = this.sign(HABITATS[h].zh, pts[k].clone().add(new THREE.Vector3(0, -0.02, 1.35)), { height: 0.62 });
      s.renderOrder = 2;
      return { obj: d as THREE.Object3D, ok: h === home, cy: 0.6, r: 1.25 };
    });
    void this.ask(`${w.zh}住在哪裡？`);
    await this.choose(objs, { skill: `${w.zh}的家`, hint: { text: w.fact } });
    audio.sfx.hop();
    const to = objs.find((o) => o.ok)!.obj.position.clone().add(new THREE.Vector3(0, 0.36, 0.45));
    await this.move(a, to, 0.8, 1.2, 0.62);
    await this.cheer(a, 0.8, `${w.zh}住在${HABITATS[home].zh}。${w.fact}`);
  }

  private async eggs() {
    const lays = Math.random() < 0.5;
    const right = pick((lays ? EGG_LAYERS : LIVE_BIRTH).filter((x) => !this.used.includes(x)));
    this.used.push(right);
    const opts = shuffle([right, ...sample(lays ? LIVE_BIRTH : EGG_LAYERS, 2)]);
    const { pts } = this.layout(3, { base: 0.4, gap: 2.3, above: 0.4 });
    const objs = opts.map((k, n) => ({ obj: this.modelOption(k, pts[n], 1.7, n), ok: k === right }));
    void this.ask(lays ? "誰的寶寶從蛋（卵）裡出來？" : "誰會直接生出寶寶，不是下蛋？", lays ? "誰的寶寶，是從蛋裡面出來的？" : "誰會直接生出小寶寶，不是下蛋？");
    await this.choose(objs, { skill: lays ? "卵生動物" : "胎生動物", hint: lays ? "鳥、魚、昆蟲、青蛙和烏龜，都是從蛋或卵裡出生的。" : "身上有毛、會喝媽媽的奶的動物，通常直接生寶寶。" });
    await this.cheer(objs.find((o) => o.ok)!.obj, 0.9, `${wordOf(right).zh}${lays ? "的寶寶從蛋裡出來" : "會直接生寶寶"}。`);
  }

  private async legs() {
    const animal = pick(Object.keys(LEG_COUNT).filter((x) => !this.used.includes(x)));
    this.used.push(animal);
    const { pts, top } = this.layout(4, { base: 0.3, above: 2.4 });
    const m = model(animal, 2.1);
    m.position.set(0, top + 0.2, 0);
    this.root.add(m);
    this.perch(m);
    const w = wordOf(animal), n = LEG_COUNT[animal];
    const objs = [0, 2, 4, 6].map((v, k) => ({ obj: this.blockOption(String(v), pts[k], k), ok: v === n }));
    void this.ask(`${w.zh}有幾隻腳？`);
    await this.choose(objs, { skill: "動物的腳", hint: "鳥有兩隻腳，昆蟲有六隻腳，住在水裡的魚沒有腳。" });
    await this.cheer(m, 1, n ? `${w.zh}有${{ 2: "兩", 4: "四", 6: "六" }[n]}隻腳。` : `${w.zh}沒有腳，牠用尾巴和鰭游泳。`);
  }
}

export class FloatLab extends Stage {
  private items = pickSkillsFor(this.ctx, FLOAT_ITEMS, (f) => f.zh, 5);
  private water: THREE.Mesh | null = null;

  private tank(y: number, w: number) {
    const base = cached(`lab-${w}`, () => grp([box(w + 0.4, 0.3, 2.2, "#c98d5a", { p: [0, 0, 0] })]));
    base.position.y = y;
    this.root.add(base);
    this.water = new THREE.Mesh(cached(`lab-water-${w}`, () => box(w, 2.3, 1.7, "#ffffff", {}, 0.08)).geometry, glass("#55b7ee", 0.5));
    this.water.position.set(0, y + 1.3, 0);
    const wall = new THREE.Mesh(cached(`lab-glass-${w}`, () => box(w + 0.16, 3, 1.86, "#ffffff", {}, 0.1)).geometry, glass("#e9fbff", 0.2));
    wall.position.set(0, y + 1.62, 0);
    this.root.add(this.water, wall);
    return y + 2.45;
  }

  private async drop(o: THREE.Object3D, x: number, surface: number, floats: boolean, size: number) {
    await this.move(o, new THREE.Vector3(x, surface + 0.9, 0), 0.35, 0.5);
    await this.tl.tween(0.35, (k) => { o.position.y = surface + 0.9 - k * k * 1.1; }, ease.linear);
    audio.sfx.splash();
    this.burstAt(new THREE.Vector3(x, surface, 0.4), 8);
    const from = o.position.y;
    if (floats) {
      const rest = surface - size * 0.42;
      await this.tl.tween(1.3, (k) => { o.position.y = rest + (from - rest) * (1 - k) - Math.sin(k * Math.PI * 3) * 0.45 * (1 - k); }, ease.linear);
      this.float(o, 0.06);
    } else {
      const rest = surface - 2.28;
      await this.tl.tween(1.2, (k) => { o.position.y = from + (rest - from) * k; o.rotation.z = Math.sin(k * 5) * 0.2 * (1 - k); }, ease.inOut);
    }
  }

  async round(i: number) {
    if (this.ctx.level === 2) return this.compare(i);
    const it = this.items[i];
    const { pts, top } = this.layout(2, { base: 0.3, gap: 2.6, above: 4.9 });
    const surface = this.tank(top + 0.2, 4.4);
    const g = new THREE.Group();
    g.add(model(it.key, 1.15));
    g.position.set(0, surface + 1.0, 0);
    this.root.add(g);
    this.float(g, 0.12);
    const opts = [["↑ 浮", true], ["↓ 沉", false]] as const;
    const objs = opts.map(([t, v], k) => ({ v, obj: this.blockOption(t, pts[k], k ? 5 : 1, { w: 2.1, size: 1.25 }) }));
    void this.ask(`猜猜看：${it.zh}會浮還是沉？`, `猜猜看，把${it.zh}放進水裡，會浮起來，還是沉下去？`);
    // 預測沒有對錯，選完就做實驗
    const guess = await new Promise<boolean>((done) => objs.forEach((o) => this.addTap(o.obj, () => done(o.v), { cy: 0.6, r: 1.15, ok: o.v === it.floats })));
    this.clearTaps();
    audio.sfx.tap();
    void this.jump(objs.find((o) => o.v === guess)!.obj, 0, 0.3);
    await this.drop(g, 0, surface, it.floats, 1.15);
    const right = guess === it.floats;
    if (this.ctx.level === 0) this.record(true);
    else this.record(right, it.zh);
    if (right) await this.cheer(g, 0.6, `猜對了，${it.zh}${it.floats ? "浮起來了" : "沉下去了"}。`, it.why);
    else {
      this.ctx.hud.toast(`${it.zh}${it.floats ? "浮起來了！" : "沉下去了！"}`);
      await audio.say(`哇，跟猜的不一樣！${it.zh}${it.floats ? "浮起來了" : "沉下去了"}。`, it.why);
      await this.tl.wait(2);
    }
  }

  private async compare(i: number) {
    const wantFloat = i % 2 === 0;
    const right = pick(FLOAT_ITEMS.filter((f) => f.floats === wantFloat));
    const opts = shuffle([right, ...sample(FLOAT_ITEMS.filter((f) => f.floats !== wantFloat), 2)]);
    const { pts, top } = this.layout(3, { base: 0.3, above: 4.2 });
    const surface = this.tank(top + 0.2, 4.8);
    const objs = opts.map((o, k) => ({ obj: this.modelOption(o.key, pts[k], 1.2, k), ok: o === right, item: o }));
    void this.ask(wantFloat ? "哪一個會浮起來？" : "哪一個會沉下去？");
    await this.choose(objs, { skill: right.zh, hint: "輕重不是重點，想想裡面是不是藏著空氣。" });
    void this.ask("一起放進水裡看看", "我們全部放進水裡，看看對不對。");
    await Promise.all(objs.map((o, k) => this.tl.wait(k * 0.5 + 0.01).then(() => this.drop(o.obj, (k - 1) * 1.5, surface, o.item.floats, 1.2))));
    await this.cheer(objs.find((o) => o.ok)!.obj, 0.6, right.why);
  }
}

/** 真正的光影：拖動太陽，影子就會跟著跑。 */
export class Shadow extends Stage {
  protected pitch = 0.62;
  private angle = 0.5;
  private sunBall: THREE.Object3D | null = null;
  private dragging = false;
  private target = 0;
  private active = false;
  private readonly orbit = 3.6;

  private setSun(a: number) {
    this.angle = Math.min(1, Math.max(0, a));
    const t = Math.PI * (1 - this.angle);
    // 太陽在物體後方繞半圈，影子落在前方
    const x = Math.cos(t) * this.orbit, z = -Math.sin(t) * this.orbit * 0.55 - 0.6;
    this.sunBall?.position.set(x, 3.1 + Math.sin(t) * 0.7, z);
    this.sun.position.set(x * 2.2, 5.4, z * 2.2);
    this.sun.target.position.set(0, 0, 0);
  }
  /** 影子尖端的位置（物體高約 1.7）。 */
  private tip(a: number) {
    const t = Math.PI * (1 - a);
    const x = Math.cos(t) * this.orbit, z = -Math.sin(t) * this.orbit * 0.55 - 0.6;
    const k = 1.7 / (5.4 - 1.7);
    return new THREE.Vector3(-x * 2.2 * k, 0.02, -z * 2.2 * k);
  }

  async round(i: number) {
    const lv = this.ctx.level;
    this.fit(6.8, 6.6, 0.75);
    this.guide.visible = this.hero.visible = false;
    const lawn = cached("lawn", () => cyl(4, 4, 0.1, "#e9f3c4", { p: [0, -0.03, 0.4] }, 48));
    lawn.castShadow = false;
    this.root.add(lawn);
    const who = ["tree", "rabbit", "penguin", "cat", "flower"][i % 5];
    const m = model(who, 1.75);
    this.root.add(m);
    if (lv === 2) return this.reason(i, who);
    this.sunBall = new THREE.Group();
    this.sunBall.add(model("sun", 1.35));
    this.root.add(this.sunBall);
    do { this.target = 0.12 + Math.random() * 0.76; } while (Math.abs(this.target - 0.5) < 0.2);
    this.setSun(this.target > 0.5 ? 0.12 : 0.88);
    const spot = this.tip(this.target);
    const bunny = model(lv === 0 ? "frog" : "mouse", 0.75);
    bunny.position.copy(spot).multiplyScalar(0.92);
    this.root.add(bunny);
    const ring = cached("ring", () => cyl(0.62, 0.62, 0.04, "#ffcf3d", {}, 30));
    ring.castShadow = false;
    ring.position.copy(bunny.position).setY(0.03);
    this.root.add(ring);
    const zh = lv === 0 ? "青蛙" : "老鼠";
    void this.ask(`拖太陽，讓影子幫${zh}遮陽`, `好熱喔！拖一拖太陽，讓影子蓋住${zh}。`);
    this.startAngle = this.angle;
    this.moves = 0;
    this.active = true;
    const tolerance = lv === 0 ? 0.07 : 0.045;
    await new Promise<void>((done) => (this.check = () => {
      if (Math.abs(this.angle - this.target) < tolerance) { this.active = false; done(); }
    }));
    this.dragging = false;
    this.record(this.moves <= (lv === 0 ? 4 : 2), "影子的方向");
    await this.tl.tween(0.3, (k) => this.setSun(this.angle + (this.target - this.angle) * k));
    await this.cheer(bunny, 0.6, i === 0 ? "影子和太陽，總是在相反的那一邊。" : `${zh}涼快多了，謝謝你！`);
  }
  private check: () => void = () => {};
  private moves = 0;
  private startAngle = 0;

  private async reason(_i: number, who: string) {
    const angles = [0.1, 0.5, 0.9];
    const right = Math.floor(Math.random() * 3);
    this.setSun(angles[right]);
    const objs = angles.map((a, k) => {
      const t = Math.PI * (1 - a);
      const g = new THREE.Group();
      const cloud = model("cloud", 1.7);
      cloud.castShadow = false;
      g.add(cloud);
      g.position.set(Math.cos(t) * 2.7, 2.6 + Math.sin(t) * 0.6, -Math.sin(t) * 2 - 0.4);
      this.root.add(g);
      this.float(g, 0.08);
      return { obj: g as THREE.Object3D, ok: k === right, cy: 0.4, r: 1 };
    });
    void this.ask("看影子，太陽躲在哪朵雲後面？", `看看${wordOf(who).zh}的影子，猜一猜，太陽躲在哪一朵雲後面？`);
    await this.choose(objs, { skill: "推理光源", hint: "影子在這一邊，太陽就在相反的那一邊。" });
    const c = objs[right].obj;
    const s = model("sun", 1.5);
    s.castShadow = false;
    s.position.copy(c.position).add(new THREE.Vector3(0, 0, -0.3));
    this.root.add(s);
    void this.tl.tween(0.8, (k) => { s.position.y = c.position.y + k * 0.9; });
    await this.cheer(s, 0.8, "找到太陽了！影子在太陽的相反邊。");
  }

  private dragTo(p: PointerInfo) {
    const c = this.screenOf(this.scene);
    this.setSun(0.5 + (p.x - c.x) / (this.orbit * 2 * this.unitPx()) );
  }
  protected onDown(p: PointerInfo) { if (this.active) { this.dragging = true; this.moves++; this.dragTo(p); } }
  protected onMove(p: PointerInfo) { if (this.active && this.dragging) { this.dragTo(p); if (Math.abs(this.angle - this.startAngle) > 0.05) this.check(); } }
  protected onUp() { this.dragging = false; if (this.active) this.check(); }

  solution(): Step[] {
    if (this.ctx.level === 2) return super.solution();
    if (!this.active) return [];
    const c = this.screenOf(this.scene);
    const at = (a: number) => ({ x: c.x + (a - 0.5) * this.orbit * 2 * this.unitPx(), y: c.y });
    return [{ drag: [at(this.angle), at((this.angle + this.target) / 2), at(this.target)] }];
  }
}
