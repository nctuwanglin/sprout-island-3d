import * as THREE from "three";
import { audio } from "../core/audio";
import { textPlane } from "../core/text";
import { makeSum, nearNumbers, stoneSequence, zhCount, zhNum } from "../content/lessons";
import { model } from "../models";
import { bake, box, cached, cyl, grp, sph } from "../models/kit";
import { glass, Stage, type Step } from "./stage";
import { ease, pick, rand, sample, shuffle } from "./util";

const numClip = (n: number) => ({ text: zhNum(n), clip: n <= 10 ? `num-${n}` : undefined });

export class Feed extends Stage {
  private want = 0;
  private bowl: THREE.Object3D[] = [];
  private outside: THREE.Object3D[] = [];
  private busy = false;
  private counter: THREE.Mesh | null = null;
  private base = 0;

  private showCount(n: number) {
    this.counter?.removeFromParent();
    this.counter = this.sign(String(n), new THREE.Vector3(1.85, this.ctx.level === 2 ? 4.3 : 3.5, 0.6), { height: 1.05, aspect: 1.15 });
  }
  private bowlSpot(i: number) {
    if (this.ctx.level === 2) return new THREE.Vector3(((i % 5) - 2) * 0.82, 2.72 - Math.floor(i / 5) * 0.82, 0.55);
    const ring = i < 5 ? i : i - 5;
    return new THREE.Vector3((ring - 2) * 0.62, 2.02 + (i >= 5 ? 0.62 : 0), i >= 5 ? 0.35 : 0.75);
  }

  async round(i: number) {
    const lv = this.ctx.level;
    this.base = lv === 2 ? 3 + ((i * 2 + Math.floor(rand(0, 5))) % 6) : 0;
    this.want = lv === 0 ? 1 + ((i + Math.floor(rand(0, 5))) % 5) : lv === 1 ? 4 + ((i * 2 + Math.floor(rand(0, 7))) % 7) : 10 - this.base;
    const animal = pick(["rabbit", "monkey", "pig", "elephant", "panda", "mouse"]);
    const food = pick(["strawberry", "apple", "carrot", "banana", "orange"]);
    const total = Math.min(this.want + 3, 12);
    const cols = this.portrait ? 4 : 6, rows = Math.ceil(total / cols);
    const low = 0.95 * (rows - 1);
    { const tall = lv === 2 ? 0.9 : 0; this.fit(6.2, 5.3 + low + tall, (4.6 - low + tall) / 2 - 0.25); }
    this.bowl = []; this.outside = [];

    const a = new THREE.Group();
    a.add(model(animal, 2.5));
    a.position.set(lv === 2 ? -0.4 : 0, lv === 2 ? 2.9 : 1.75, -0.9);
    this.root.add(a);
    const table = cached("feed-table", () => grp([box(4.6, 0.24, 2.2, "#d99a5b", { p: [0, 1.6, 0] }, 0.1), box(4.2, 1.5, 1.5, "#c07f42", { p: [0, 0.8, -0.2] }, 0.1)]));
    this.root.add(table);
    if (lv === 2) {
      const tray = cached("ten-tray", () => grp([box(4.4, 1.85, 0.16, "#fff6df", { p: [0, 2.68, 0.35] }), ...Array.from({ length: 10 }, (_, k) => cyl(0.36, 0.36, 0.05, "#f0dcb0", { p: [((k % 5) - 2) * 0.82, 3.08 - Math.floor(k / 5) * 0.82, 0.45], r: [Math.PI / 2, 0, 0] }))]));
      this.root.add(tray);
      for (let k = 0; k < this.base; k++) { const m = model(food, 0.66); m.position.copy(this.bowlSpot(k)); this.root.add(m); this.popIn(m, k * 0.05); }
    } else {
      const plate = cached("plate", () => cyl(1.75, 1.4, 0.16, "#fffaf2", { p: [0, 1.82, 0.6] }, 36));
      this.root.add(plate);
    }
    for (let k = 0; k < total; k++) {
      const row = Math.floor(k / cols), inRow = Math.min(cols, total - row * cols);
      const g = new THREE.Group();
      g.add(model(food, 0.82));
      const home = new THREE.Vector3((k - row * cols - (inRow - 1) / 2) * 1.02, 0.12 - row * 0.95, 2.1);
      g.position.copy(home);
      g.userData.home = home;
      this.root.add(g);
      this.popIn(g, 0.1 + k * 0.03);
      this.outside.push(g);
      this.addTap(g, () => void this.toggle(g), { cy: 0.4, r: 0.55 });
    }
    this.showCount(this.base);
    const zh: Record<string, string> = { strawberry: "顆草莓", apple: "顆蘋果", carrot: "根紅蘿蔔", banana: "根香蕉", orange: "顆橘子" };
    const unit = zh[food];
    if (lv === 2) void this.ask(`再放幾個，才會有 10 個？`, `盤子上有${zhCount(this.base)}${unit}，再放幾個，才會剛好有十個？`);
    else void this.ask(`我想吃 ${this.want} ${unit}`, `我想吃${zhCount(this.want)}${unit}，請放到盤子上，再按好了。`);

    let misses = 0;
    await new Promise<void>((done) => {
      this.ctx.hud.controls([{ label: "好了！", aria: "放好了", cls: "go", id: "ok", onClick: async () => {
        if (this.busy) return;
        const n = this.bowl.length;
        if (n === this.want) { this.ctx.hud.controls(null); this.clearTaps(); done(); return; }
        misses++;
        audio.sfx.oops();
        void this.wiggle(a);
        const diff = this.want - n;
        const msg = diff > 0 ? (misses > 1 ? `還差${zhCount(diff)}個，再放一些。` : "好像還不夠，再數數看。") : misses > 1 ? `多了${zhCount(-diff)}個，點一下拿回來。` : "好像太多了，再數數看。";
        this.ctx.hud.toast(msg);
        void audio.say(msg);
      } }]);
    });
    this.record(misses === 0, lv === 2 ? `${this.base}+${this.want}=10` : `數到 ${this.want}`);
    // 一口一口吃掉，再數一次
    if (lv === 2) await this.cheer(a, 1.4, `${zhNum(this.base)}加${zhNum(this.want)}，剛好是十。`);
    else {
      for (const b of this.bowl) { await this.move(b, new THREE.Vector3(0, 3.1, -0.1), 0.2, 0.2, 0.2); b.visible = false; audio.sfx.pop(); }
      await this.cheer(a, 1.4, `${zhCount(this.want)}${unit}，好好吃，謝謝你！`);
    }
  }

  private async wiggle(o: THREE.Object3D) { await this.tl.tween(0.5, (k) => { o.rotation.y = Math.sin(k * Math.PI * 4) * 0.25; }, ease.linear); }

  private async toggle(g: THREE.Object3D) {
    if (this.busy) return;
    this.busy = true;
    if (this.outside.includes(g)) {
      if (this.base + this.bowl.length < 10) {
        this.outside = this.outside.filter((x) => x !== g);
        this.bowl.push(g);
        const n = this.base + this.bowl.length;
        this.showCount(n);
        void audio.say(numClip(n).clip ? { text: zhNum(n) } : zhNum(n));
        audio.sfx.hop();
        await this.move(g, this.bowlSpot(n - 1), 0.28, 0.6, 0.8);
      }
    } else {
      this.bowl = this.bowl.filter((x) => x !== g);
      this.outside.push(g);
      this.showCount(this.base + this.bowl.length);
      audio.sfx.tap();
      await Promise.all([this.move(g, g.userData.home as THREE.Vector3, 0.28, 0.5, 1), ...this.bowl.map((b, k) => this.move(b, this.bowlSpot(this.base + k), 0.28, 0))]);
    }
    this.busy = false;
  }
  solution(): Step[] {
    if (this.busy || !document.querySelector('[data-id="ok"]')) return [];
    if (this.bowl.length < this.want && this.outside.length) return [this.screenOf(this.outside[0], 0.4)];
    return [{ dom: "ok" }];
  }
}

export class Stones extends Stage {
  rounds = 3;
  async round() {
    const { seq, rule } = stoneSequence(this.ctx.level);
    const n = seq.length;
    const holes = new Set(sample(Array.from({ length: n - 1 }, (_, k) => k + 1), this.ctx.level === 0 ? 2 : 3));
    const per = this.portrait ? 3 : n;
    const rows = Math.ceil(n / per);
    const optBase = 0.3, riverY = 2.5;
    this.fit(Math.max(per * 1.75, 5.6), riverY + rows * 2.35);
    const river = new THREE.Mesh(cached("river", () => box(30, 0.2, 1, "#6cc4ef", {}, 0.05)).geometry, glass("#5fbef0", 0.75));
    river.position.set(0, riverY - 0.35, -0.6);
    river.scale.set(1, 1, rows * 2 + 1);
    this.root.add(river);
    const spots = seq.map((_, k) => {
      const r = Math.floor(k / per), c = r % 2 ? per - 1 - (k % per) : k % per;
      const inRow = Math.min(per, n - r * per);
      return new THREE.Vector3((c - (per - 1) / 2) * 1.75 + (r % 2 ? 0 : ((per - inRow) * 0)), riverY + r * 2.35, -r * 0.4);
    });
    const labels: THREE.Mesh[] = [];
    const put = (k: number, text: string, hole = false) => {
      labels[k]?.removeFromParent();
      const t = textPlane(text, { color: hole ? "#ffffff" : "#3b3350", height: 1.0, outline: hole ? "#4a6f96" : undefined });
      t.position.copy(spots[k]).add(new THREE.Vector3(0, 0.16, 0.9));
      this.root.add(t);
      labels[k] = t;
    };
    spots.forEach((s, k) => {
      const hole = holes.has(k);
      const st = cached(hole ? "step-hole" : "step", () => grp([cyl(0.72, 0.8, 0.75, hole ? "#8fb4d6" : "#f1e4c8", { p: [0, 0.12, 0] }, 26), cyl(0.66, 0.7, 0.1, hole ? "#a9c8e6" : "#fff6e0", { p: [0, 0.5, 0] }, 26)]));
      st.position.copy(s);
      this.root.add(st);
      put(k, hole ? "？" : String(seq[k]), hole);
    });
    const walker = new THREE.Group();
    walker.add(model("frog", 1.15));
    walker.position.copy(spots[0]).add(new THREE.Vector3(0, 0.55, 0));
    this.root.add(walker);
    void this.ask(`青蛙要過河：${rule}`, `青蛙要過河，${rule}，把少掉的數字找回來。`);
    let options: THREE.Object3D[] = [];
    for (let k = 1; k < n; k++) {
      if (holes.has(k)) {
        const step = Math.abs(seq[1] - seq[0]);
        const wrong = shuffle([seq[k] + step, seq[k] - step, seq[k] + 1, seq[k] - 1, seq[k] + 2 * step]).filter((x, j, arr) => x > 0 && x !== seq[k] && x !== seq[k - 1] && arr.indexOf(x) === j).slice(0, 2);
        const vals = shuffle([seq[k], ...wrong]);
        options = vals.map((v, j) => this.blockOption(String(v), new THREE.Vector3((j - 1) * 1.9, optBase, 1.2), j, { size: 1.3 }));
        this.point(labels[k], 0.5);
        void audio.say(`${zhNum(seq[k - 1])}的下一個，是多少？`);
        await this.choose(options.map((obj, j) => ({ obj, ok: vals[j] === seq[k], cy: 0.65, r: 0.9 })), { skill: `${rule} ${seq[k]}`, hint: `一起念：${seq.slice(Math.max(0, k - 3), k).map(zhNum).join("，")}，接下來呢？` });
        audio.sfx.slot();
        put(k, String(seq[k]));
        this.burst(labels[k], 0, 8);
        this.root.children.filter((c) => c.position.z === 1.2).forEach((c) => c.removeFromParent());
      }
      audio.sfx.hop();
      void audio.say(numClip(seq[k]));
      await this.move(walker, spots[k].clone().add(new THREE.Vector3(0, 0.55, 0)), 0.5, 1);
      await this.tl.wait(0.35);
    }
    await this.cheer(walker, 0.8, "過河成功！");
  }
}

export class Bubbles extends Stage {
  async round(i: number) {
    const lv = this.ctx.level;
    const s = makeSum(lv, i % 2 === 1);
    const opts = nearNumbers(s.answer, 3);
    const { pts } = this.layout(3, { base: 0.3, above: 4.9 });
    const y0 = 2.55;
    const tank = new THREE.Mesh(cached("tank", () => box(5.7, 3.1, 1.6, "#ffffff", {}, 0.25)).geometry, glass("#8fdcf7", 0.2));
    tank.position.set(0, y0 + 1.6, 0);
    this.root.add(tank);
    const base = cached("tank-base", () => grp([box(5.9, 0.3, 1.8, "#f3dc9b", { p: [0, 0, 0] }), sph(0.2, "#ff9d8d", { p: [-2.3, 0.25, 0.3] }), ...[2.2, 2.45].map((x) => cyl(0.05, 0.08, 0.7, "#5fb552", { p: [x, 0.4, -0.2] }))]));
    base.position.y = y0;
    this.root.add(base);
    const eq = this.sign(`${s.a} ${s.minus ? "−" : "＋"} ${s.b} ＝ ？`, new THREE.Vector3(0, y0 + 3.85, 0), { height: 1.15 });

    // 每隻魚有自己的位置：左群、右群；第三級排成十格方便湊十
    const n = s.minus ? s.a : s.a + s.b;
    const small = n > 10 ? 0.62 : n > 6 ? 0.74 : 0.86;
    const spot = (k: number, merged: boolean) => {
      if (n > 10) return new THREE.Vector3((k % 10 % 5) * 0.52 - 2.35 + (k >= 10 ? 2.65 : 0), y0 + 2.15 - Math.floor((k % 10) / 5) * 0.85, 0.5);
      const left = merged || s.minus ? n : s.a;
      const idx = !merged && !s.minus && k >= s.a ? k - s.a : k;
      const size = !merged && !s.minus && k >= s.a ? s.b : left;
      const cols = Math.min(size, merged || s.minus ? 5 : 3), r = Math.floor(idx / cols);
      const cx = merged || s.minus ? 0 : k < s.a ? -1.45 : 1.45;
      return new THREE.Vector3(cx + ((idx % cols) - (cols - 1) / 2) * 0.92, y0 + 2.2 - r * 0.85, 0.5);
    };
    const fish = Array.from({ length: n }, (_, k) => {
      const g = new THREE.Group();
      const m = cached(!s.minus && k >= s.a ? "fish-blue" : "fish-orange", () => fishModel(!s.minus && k >= s.a ? "#4f9bee" : "#ff8a4c"));
      m.scale.setScalar(small);
      g.add(m);
      g.position.copy(spot(k, false));
      this.root.add(g);
      this.popIn(g, k * 0.04);
      return g;
    });
    const sayQ = s.minus ? `${zhCount(s.a)}條魚，游走了${zhCount(s.b)}條，還剩幾條？` : `${zhCount(s.a)}條橘色的魚，和${zhCount(s.b)}條藍色的魚，一共有幾條？`;
    void this.ask(s.minus ? "游走一些，還剩幾條？" : "合起來有幾條？", sayQ);
    await this.tl.wait(s.minus ? 2.2 : 1.2);
    if (s.minus) {
      audio.sfx.splash();
      // 留下淡淡的泡泡，孩子可以看出「原來有幾條」
      await Promise.all(fish.slice(n - s.b).map((f, k) => this.move(f, new THREE.Vector3(9, f.position.y + 0.4, 0.5), 0.9 + k * 0.08, 0.3)));
      fish.slice(n - s.b).forEach((f) => (f.visible = false));
      for (let k = n - s.b; k < n; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), glass("#ffffff", 0.45)); b.position.copy(spot(k, false)).setY(spot(k, false).y + 0.2); this.root.add(b); }
    }
    const objs = opts.map((v, k) => ({ obj: this.blockOption(String(v), pts[k], k, { size: 1.4 }), ok: v === s.answer }));
    const answer = this.choose(objs, { skill: `${s.a}${s.minus ? "−" : "＋"}${s.b}`, hint: n > 10 ? (s.minus ? "先看左邊的十條，再看右邊的。" : "先把左邊湊成十條，再加剩下的。") : "點一點小魚，一條一條數數看。" });
    // 點魚可以數數
    let count = 0;
    const seen = new Set<number>();
    fish.forEach((f, k) => {
      if (!f.visible) return;
      this.addTap(f, () => {
        if (seen.has(k)) { count = 0; seen.clear(); }
        seen.add(k);
        count++;
        void audio.say(zhNum(count));
        void this.jump(f, 0, 0.3);
      }, { cy: 0.3, r: 0.42 });
    });
    await answer;
    eq.removeFromParent();
    this.sign(`${s.a} ${s.minus ? "−" : "＋"} ${s.b} ＝ ${s.answer}`, new THREE.Vector3(0, y0 + 3.85, 0), { height: 1.15 });
    if (!s.minus && n <= 10) await Promise.all(fish.map((f, k) => this.move(f, spot(k, true), 0.5, 0.1)));
    await this.cheer(eq.parent ?? tank, 1.8, `${zhNum(s.a)}${s.minus ? "減" : "加"}${zhNum(s.b)}，等於${zhNum(s.answer)}。`);
  }
}
const fishModel = (c: string) => grp([
  sph(0.34, c, { p: [0, 0.34, 0], s: [1.2, 0.9, 0.7] }, 16), box(0.16, 0.44, 0.1, c, { p: [-0.48, 0.34, 0] }, 0.05), box(0.2, 0.14, 0.08, "#ffffff", { p: [0, 0.34, 0.22] }, 0.03),
  sph(0.075, "#ffffff", { p: [0.22, 0.42, 0.2] }, 10), sph(0.045, "#2f2a3a", { p: [0.24, 0.42, 0.26] }, 8),
]);

export class Seesaw extends Stage {
  private beam = new THREE.Group();
  async round(i: number) {
    const lv = this.ctx.level;
    let l = 1 + Math.floor(rand(0, lv === 0 ? 5 : 7)), r = l;
    while (r === l) r = 1 + Math.floor(rand(0, lv === 0 ? 5 : 7));
    if (lv === 2) { l = 11 + Math.floor(rand(0, 88)); do { r = Math.random() < 0.5 ? Number([...String(l)].reverse().join("")) : l + Math.floor(rand(-12, 12)); } while (r === l || r < 10 || r > 99); }
    const above = lv === 1 ? 4.7 : 5;
    const y = lv === 1 ? 2.4 : 0;
    const { pts } = lv === 1 ? this.layout(3, { base: 0.3, above }) : (this.fit(6.6, above), { pts: [] as THREE.Vector3[] });
    const stand = cached("stand", () => grp([cyl(0.12, 0.75, 1.5, "#a07be0", { p: [0, 0.75, 0] }, 4), cyl(0.16, 0.16, 1.1, "#ffcf3d", { p: [0, 1.5, 0], r: [Math.PI / 2, 0, 0] })]));
    stand.position.y = y;
    this.root.add(stand);
    this.beam = new THREE.Group();
    this.beam.position.set(0, y + 1.55, 0);
    this.beam.add(bake(grp([box(6, 0.2, 1, "#ff9f5b", {}), ...[-1, 1].map((s) => cyl(1.1, 0.95, 0.14, "#fff3dc", { p: [s * 2, 0.16, 0] }, 28))])));
    this.root.add(this.beam);
    const fruit = pick(["apple", "orange", "strawberry"]);
    const pile = (n: number, side: number, from = 0) => {
      const g = new THREE.Group();
      for (let k = from; k < n; k++) {
        const m = model(fruit, 0.66);
        const row = Math.floor(k / 3);
        m.position.set(side * 2 + ((k % 3) - 1) * 0.64, 0.24 + row * 0.62, 0.1);
        g.add(m);
      }
      this.beam.add(g);
      return g;
    };
    const tilt = (a: number, b: number) => this.tl.tween(0.9, (k) => { this.beam.rotation.z = Math.sign(a - b) * 0.16 * k; }, ease.bounce);

    if (lv === 1) {
      const more = Math.max(l, r), less = Math.min(l, r);
      const leftMore = l > r;
      const need = more - less;
      pile(l, -1); pile(r, 1);
      void tilt(l, r);
      const objs = nearNumbers(need, 3).map((v, k) => ({ obj: this.blockOption(String(v), pts[k], k, { size: 1.4 }), ok: v === need, v }));
      void this.ask("再放幾個，兩邊才會一樣多？", `一邊有${zhCount(more)}個，一邊有${zhCount(less)}個，再放幾個才會一樣多？`);
      await this.choose(objs, { skill: `${less}和${more}差多少`, hint: `從${zhNum(less)}開始往上數，數到${zhNum(more)}。` });
      const add = pile(more, leftMore ? 1 : -1, less);
      add.children.forEach((c, k) => this.popIn(c, k * 0.1));
      const z = this.beam.rotation.z;
      await this.tl.tween(0.9, (k) => { this.beam.rotation.z = z * (1 - k); }, ease.bounce);
      await this.cheer(this.beam, 1.2, `${zhNum(less)}加${zhNum(need)}是${zhNum(more)}，一樣多了！`);
      return;
    }
    const big = lv === 0 || i % 2 === 0;
    const sides = [{ n: l, s: -1 }, { n: r, s: 1 }].map(({ n, s }) => {
      let obj: THREE.Object3D;
      if (lv === 0) obj = pile(n, s);
      else { obj = this.block(String(n), s < 0 ? "#5bb7f0" : "#ff8a7a", { size: 1.7 }); obj.position.set(s * 2, 0.24, 0); this.beam.add(obj); }
      const probe = new THREE.Object3D();
      probe.position.set(s * 2, 0.2, 0);
      this.beam.add(probe);
      return { obj: probe, ok: big ? n === Math.max(l, r) : n === Math.min(l, r), cy: 0.8, r: 1.35, n, real: obj };
    });
    void this.ask(lv === 0 ? "哪一邊比較多？" : big ? "哪個數字比較大？" : "哪個數字比較小？");
    await this.choose(sides, { skill: lv === 0 ? "比多少" : "兩位數比大小", hint: lv === 0 ? "一邊一邊慢慢數。" : "先比十位，十位一樣再比個位。" });
    await tilt(l, r);
    const [hi, lo] = [Math.max(l, r), Math.min(l, r)];
    await this.cheer(sides.find((s) => s.ok)!.obj, 1, lv === 0 ? `${zhCount(hi)}個比${zhCount(lo)}個多。` : `${zhNum(hi)}比${zhNum(lo)}大。`);
  }
}
