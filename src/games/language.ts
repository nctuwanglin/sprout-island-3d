import * as THREE from "three";
import { audio, type Speech } from "../core/audio";
import type { PointerInfo } from "../core/engine";
import { textPlane } from "../core/text";
import { COMPOUNDS, EASY_SYMBOLS, LETTER_CONFUSE, LETTER_WORDS, LIFE, LOOKALIKE, PICTO, soundsAlike, symClip, SYMBOLS } from "../content/lessons";
import { EASY_UPPER, HAN, LOWER, UPPER } from "../content/strokes";
import { model } from "../models";
import { bake, box, cached, cone, cyl, grp, sph } from "../models/kit";
import { Stage, type Step } from "./stage";
import { ease, pickSkillsFor, sample, shuffle } from "./util";

const ABC = [..."abcdefghijklmnopqrstuvwxyz"];
const letterClip = (l: string): Speech => ({ text: l.toUpperCase(), lang: "en", clip: `letter-${l}` });

export class Balloons extends Stage {
  rounds = 6;
  private letters = this.ctx.level === 2
    ? pickSkillsFor(this.ctx, LETTER_WORDS, ([l]) => l, 6)
    : pickSkillsFor(this.ctx, ABC, (l) => l, 6).map((l) => [l, LETTER_WORDS.find((x) => x[0] === l)?.[1] ?? ""] as [string, string]);

  private balloon(text: string, at: THREE.Vector3, i: number) {
    const cols = ["#ff7d6b", "#5bb7f0", "#ffc04d", "#8fd06a", "#b98cf0"];
    const col = cols[i % 5];
    const g = new THREE.Group();
    g.add(cached(`big-balloon-${col}`, () => grp([sph(0.82, col, { p: [0, 1.25, 0], s: [1, 1.12, 1] }, 28), cone(0.13, 0.2, col, { p: [0, 0.28, 0] }), cyl(0.018, 0.018, 0.9, "#8d8799", { p: [0, -0.2, 0] }, 6), sph(0.15, "#ffffff", { p: [-0.36, 1.75, 0.5], s: [1, 1.4, 0.5], r: [0, 0, 0.5] })])));
    const t = textPlane(text, { font: "latin", color: "#ffffff", outline: "#3b3350", height: 1.35 });
    t.position.set(0, 1.25, 0.86);
    g.add(t);
    g.position.copy(at);
    this.root.add(g);
    this.popIn(g, i * 0.08);
    this.float(g, 0.16);
    return g;
  }

  async round(i: number) {
    const [letter, word] = this.letters[i];
    const lv = this.ctx.level;
    const alike = [...LETTER_CONFUSE[letter]].filter((l) => lv < 2 || !soundsAlike(letter, l));
    const others = lv === 0
      ? sample(ABC.filter((l) => l !== letter && !LETTER_CONFUSE[letter].includes(l)), 2)
      : [...sample(alike, 2), ...sample(ABC.filter((l) => l !== letter && !alike.includes(l) && (lv < 2 || !soundsAlike(letter, l))), 1)];
    const opts = shuffle([letter, ...others]);
    const { pts, top } = this.layout(opts.length, { gap: 2.1, rowGap: 2.7, base: 0.5, above: lv ? 1.9 : 0 });
    const objs = opts.map((l, k) => ({ obj: this.balloon(lv === 0 ? l.toUpperCase() : l, pts[k], k), ok: l === letter, cy: 1.25, r: 0.95 }));
    let extra: Speech[] = [];
    if (lv === 0) void this.ask(`找出字母 ${letter.toUpperCase()}`, "找出這個字母，", letterClip(letter));
    if (lv === 1) {
      this.sign(letter.toUpperCase(), new THREE.Vector3(0, top + 0.85, 0), { font: "latin", height: 1.7 });
      void this.ask("找出一樣的小寫字母", letterClip(letter), "找出它的小寫字母。");
    }
    if (lv === 2) {
      const m = model(word, 1.7);
      m.position.set(0, top + 0.05, 0);
      this.root.add(m);
      this.perch(m);
      const say: Speech = { text: word, lang: "en", clip: `word-${word}` };
      extra = [say];
      void this.ask("它的英文是什麼字母開頭？", say, "是什麼字母開頭的？", say);
    }
    const hint: Speech = lv === 2 ? { text: `聽開頭的聲音`, clip: `phoneme-${letter}` } : letterClip(letter);
    await this.choose(objs, { skill: lv === 1 ? `${letter.toUpperCase()}${letter}` : letter, hint });
    const right = objs.find((o) => o.ok)!.obj;
    audio.sfx.pop();
    this.unfloat(right);
    const at = right.position.clone();
    await this.tl.tween(0.15, (k) => right.scale.setScalar(1 + k * 0.35), ease.out);
    this.burst(right, 1.25, 20);
    right.visible = false;
    if (word && lv < 2) {
      const m = model(word, 1.6);
      m.position.set(at.x, at.y + 0.4, 0);
      this.root.add(m);
      this.popIn(m);
      await this.cheer(m, 0.8, letterClip(letter));
    } else await this.cheer(null, 0, letterClip(letter), ...extra);
  }
}

export class SymbolApples extends Stage {
  rounds = 6;
  private items = this.ctx.level === 2 ? pickSkillsFor(this.ctx, LOOKALIKE.flatMap((g) => g.map((s) => ({ s, g }))), (x) => x.s, 6)
    : pickSkillsFor(this.ctx, this.ctx.level === 0 ? EASY_SYMBOLS : SYMBOLS, (s) => s, 6).map((s) => ({ s, g: [s, ...sample((this.ctx.level === 0 ? EASY_SYMBOLS : SYMBOLS).filter((x) => x !== s), this.ctx.level === 0 ? 2 : 4)] }));

  async round(i: number) {
    const { s, g } = this.items[i];
    const opts = shuffle(g);
    const spots: [number, number][] = opts.length === 3 ? [[-1.7, 3.0], [0, 4.1], [1.7, 3.0]] : [[-1.9, 2.75], [-1.1, 4.35], [0, 2.9], [1.1, 4.35], [1.9, 2.75]];
    this.fit(6.2, 5.8);
    const tree = cached("apple-tree", () => grp([
      cyl(0.42, 0.62, 2.4, "#9c6a42", { p: [0, 1.2, 0] }), cyl(0.16, 0.22, 1.2, "#9c6a42", { p: [0.7, 2.1, 0], r: [0, 0, -0.8] }),
      sph(1.9, "#7fce5c", { p: [0, 3.9, -0.4], s: [1.15, 0.95, 0.75] }, 26), sph(1.35, "#8fdc6a", { p: [1.75, 3.2, -0.4], s: [1, 0.95, 0.8] }, 22), sph(1.35, "#70c04f", { p: [-1.75, 3.2, -0.4], s: [1, 0.95, 0.8] }, 22), sph(0.9, "#9be678", { p: [0.4, 5.1, -0.5], s: [1.2, 0.8, 0.8] }, 18),
    ]));
    this.root.add(tree);
    const basket = model("basket", 1.5);
    basket.position.set(0, 0, 1.5);
    this.root.add(basket);
    const objs = opts.map((sym, k) => {
      const a = new THREE.Group();
      a.add(model("apple", 1.42));
      const t = textPlane(sym, { font: "kai", color: "#ffffff", outline: "#8f1f2c", height: 1.12 });
      t.position.set(0, 0.6, 0.72);
      a.add(t);
      a.position.set(spots[k][0], spots[k][1] - 0.6, 1.0);
      this.root.add(a);
      this.popIn(a, 0.1 + k * 0.08);
      return { obj: a, ok: sym === s, cy: 0.6, r: 0.8 };
    });
    const say: Speech = { text: s, clip: symClip(s) };
    // 第二級起不把答案寫在題目上，要真的用耳朵聽；答錯時提示才會顯示符號
    void this.ask(this.ctx.level === 0 ? `找出注音 ${s}` : "聽一聽，找出這個注音", "找一找，", say);
    await this.choose(objs, { skill: s, hint: say });
    const right = objs.find((o) => o.ok)!.obj;
    audio.sfx.hop();
    await this.move(right, new THREE.Vector3(0, 0.45, 1.5), 0.7, 0.6, 0.75);
    await this.cheer(right, 0.4, say);
  }
}

export class Hanzi extends Stage {
  private pool = this.ctx.level === 0 ? PICTO : LIFE;
  private items = pickSkillsFor(this.ctx, this.pool, (h) => h.char, 5);
  private combos = pickSkillsFor(this.ctx, COMPOUNDS, (c) => c.char, 5);

  async round(i: number) {
    if (this.ctx.level === 2) return this.combine(i);
    const it = this.items[i];
    const others = sample(this.pool.filter((h) => h.char !== it.char && !(it.char === "日" && h.char === "目") && !(it.char === "目" && h.char === "日")), this.ctx.level === 0 ? 2 : 3);
    const opts = shuffle([it, ...others]);
    const reverse = i % 2 === 1;
    const { pts, top } = this.layout(opts.length, { base: 0.3, above: 2.6 });
    const objs = opts.map((h, k) => ({ obj: reverse ? this.modelOption(h.key, pts[k], 1.4, k) : this.blockOption(h.char, pts[k], k, { font: "kai", size: 1.45 }), ok: h === it }));
    let top3d: THREE.Object3D;
    if (reverse) {
      top3d = this.sign(it.char, new THREE.Vector3(0, top + 1.15, 0), { font: "kai", height: 2.1 });
      void this.ask(`「${it.char}」是哪一個？`, `${it.word}的${it.char}，是哪一個？`);
    } else {
      top3d = model(it.key, 2);
      top3d.position.set(0, top + 0.3, 0);
      this.root.add(top3d);
      this.perch(top3d);
      void this.ask(`找出「${it.word}」的「${it.char}」`, `${it.word}的${it.char}，找一找是哪個字？`);
    }
    await this.choose(objs, { skill: it.char, hint: reverse ? `想一想，${it.word}。` : `看看圖片的樣子，再找${it.char}。` });
    // 圖和字合在一起，看圖變成字
    const right = objs.find((o) => o.ok)!.obj;
    const at = new THREE.Vector3(0, top + 1.15, 0.6);
    const zy = this.sign(it.zy, new THREE.Vector3(1.75, top + 1.15, 0.4), { font: "kai", height: 0.95 });
    this.popIn(zy, 0.3);
    if (!reverse) {
      void this.tl.tween(0.6, (k) => top3d.scale.setScalar(2 * (1 - k * 0.45)));
      void this.move(top3d, new THREE.Vector3(-1.55, top + 0.6, 0), 0.6, 0.2);
      await this.move(right, at.clone().setY(top + 0.35), 0.6, 0.4);
    } else await this.jump(right);
    await this.cheer(right, 0.8, `${it.char}，${it.word}。`);
  }

  private async combine(i: number) {
    const c = this.combos[i];
    const opts = shuffle([c.char, ...c.wrong]);
    const { pts, top } = this.layout(3, { base: 0.3, above: 2.3 });
    const n = c.parts.length, gap = n === 3 ? 1.65 : 2.1;
    const parts = c.parts.map((p, k) => {
      const b = this.block(p, ["#5bb7f0", "#ff8a7a", "#ffc04d"][k], { font: "kai", size: 1.35 });
      b.position.set((k - (n - 1) / 2) * gap, top + 0.35, 0);
      this.root.add(b);
      this.popIn(b, k * 0.15);
      return b;
    });
    const objs = opts.map((ch, k) => ({ obj: this.blockOption(ch, pts[k], k + 2, { font: "kai", size: 1.45 }), ok: ch === c.char }));
    const names = [...c.parts].join("加");
    void this.ask(`${c.parts.join(" ＋ ")} ＝ ？`, `${names}，會變成哪個字？`);
    await this.choose(objs, { skill: c.char, hint: `找找看，哪個字裡面有${[...new Set(c.parts)].join("和")}？` });
    const right = objs.find((o) => o.ok)!.obj;
    const mid = new THREE.Vector3(0, top + 0.35, 0.3);
    await Promise.all(parts.map((p) => this.move(p, mid, 0.45, 0.3, 0.3)));
    parts.forEach((p) => (p.visible = false));
    this.burstAt(mid.clone().setY(mid.y + 0.7), 18);
    await this.move(right, mid, 0.5, 0.5);
    await this.cheer(right, 0.8, `${c.char}，${c.word}的${c.char}。${c.story}`);
  }
}

/** 沿著筆畫走：小瓢蟲在前面帶路，孩子用手指拖著牠。 */
export class Trace extends Stage {
  rounds = 4;
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.2);
  private pts: THREE.Vector3[] = [];
  private at = 0;
  private dragging = false;
  private strokeDone: (() => void) | null = null;
  private bug = bake(grp([sph(0.3, "#ee4f4f", { s: [1, 1, 0.7] }), sph(0.17, "#3a3240", { p: [0, 0.28, 0.02] }), ...[-1, 1].map((s) => sph(0.07, "#3a3240", { p: [s * 0.13, -0.02, 0.19] })), ...[-1, 1].map((s) => sph(0.05, "#ffffff", { p: [s * 0.08, 0.36, 0.13] }))]), false);
  private ink: THREE.InstancedMesh | null = null;
  private strays = 0;
  private items = this.pickItems();

  private pickItems() {
    const { meta, level } = this.ctx;
    if (meta.id === "strokes") {
      const set = [["一", "二", "三", "十"], ["人", "大", "口", "山", "土", "工"], ["日", "月", "木", "中", "王"]][level];
      return pickSkillsFor(this.ctx, set, (c) => c, 4).map((c) => ({ name: c, strokes: HAN[c].strokes, say: { text: HAN[c].say } as Speech }));
    }
    const src = level === 2 ? LOWER : UPPER;
    const keys = level === 0 ? EASY_UPPER : Object.keys(src);
    return pickSkillsFor(this.ctx, keys, (c) => c, 4).map((c) => ({ name: c, strokes: src[c], say: letterClip(c.toLowerCase()) }));
  }

  private samplePath(d: string) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    const len = path.getTotalLength();
    const n = Math.max(3, Math.round(len / 2.2));
    return Array.from({ length: n + 1 }, (_, i) => { const p = path.getPointAtLength((len * i) / n); return new THREE.Vector3((p.x - 50) * 0.052, (100 - p.y) * 0.052 + 0.35, 0.2); });
  }

  async round(i: number) {
    const item = this.items[i];
    this.fit(6, 6.3);
    const board = cached(`board-${this.ctx.zone.id}`, () => grp([box(5.9, 5.9, 0.3, "#c98d5a", { p: [0, 2.95, -0.2] }, 0.25), box(5.5, 5.5, 0.3, "#fff6df", { p: [0, 2.95, -0.1] }, 0.2)]));
    this.root.add(board);
    const strokes = item.strokes.map((d) => this.samplePath(d));
    const dot = new THREE.SphereGeometry(0.3, 14, 10);
    const lay = (pts: THREE.Vector3[], color: string, z: number, s: number) => {
      const m = new THREE.InstancedMesh(dot, new THREE.MeshLambertMaterial({ color }), pts.length);
      const o = new THREE.Object3D();
      pts.forEach((p, k) => { o.position.copy(p).setZ(z); o.scale.set(s, s, 0.3); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
      this.root.add(m);
      return m;
    };
    for (const s of strokes) lay(s, "#ecd9ae", 0.08, 1.12);
    this.root.add(this.bug);
    this.strays = 0;
    void this.ask(`跟著小瓢蟲描「${item.name}」`, item.say, i === 0 ? "把手指放在小瓢蟲上，帶牠沿著路走。" : "");
    const cols = ["#ff7d6b", "#4fb3e8", "#8fce5a", "#b98cf0", "#ffb340"];
    for (let k = 0; k < strokes.length; k++) {
      const pts = strokes[k];
      this.pts = pts;
      this.at = 0;
      this.dragging = false;
      this.ink = lay(pts, cols[k % cols.length], 0.14, 1);
      this.ink.count = 1;
      const num = textPlane(String(k + 1), { bg: cols[k % cols.length], color: "#ffffff", height: 0.62, pad: 20, aspect: 1 });
      num.position.copy(pts[0]).add(new THREE.Vector3(-0.42, 0.3, 0.25));
      this.root.add(num);
      const arrow = cached("trace-arrow", () => cone(0.17, 0.32, "#c9a45c", { s: [1, 1, 0.4] }));
      const from = pts[Math.min(3, pts.length - 2)], to = pts[Math.min(5, pts.length - 1)];
      arrow.position.copy(to).setZ(0.22);
      arrow.rotation.z = Math.atan2(to.y - from.y, to.x - from.x) - Math.PI / 2;
      this.root.add(arrow);
      this.placeBug();
      await new Promise<void>((done) => (this.strokeDone = done));
      this.strokeDone = null;
      this.ink.count = pts.length;
      num.removeFromParent();
      arrow.removeFromParent();
      audio.mallet([523, 587, 659, 784, 880][k % 5]);
    }
    this.pts = [];
    this.bug.removeFromParent();
    this.record(this.strays < 3 + strokes.length, item.name);
    await this.cheer(board, 3, item.say);
  }

  private placeBug() {
    const p = this.pts[this.at], q = this.pts[Math.min(this.at + 1, this.pts.length - 1)];
    this.bug.position.copy(p).setZ(0.5);
    if (q !== p) this.bug.rotation.z = Math.atan2(q.y - p.y, q.x - p.x) - Math.PI / 2;
  }
  private hit(p: PointerInfo) {
    return p.ray.ray.intersectPlane(this.plane, new THREE.Vector3());
  }
  protected onDown(p: PointerInfo) {
    const h = this.hit(p);
    if (!h || !this.pts.length) return;
    const d = Math.hypot(h.x - this.pts[this.at].x, h.y - this.pts[this.at].y);
    if (d < 0.95) { this.dragging = true; this.advance(h); audio.sfx.tap(); }
    else { this.strays++; void this.nudge(); }
  }
  private async nudge() {
    await this.tl.tween(0.4, (k) => this.bug.scale.setScalar(1 + Math.sin(k * Math.PI * 2) * 0.25), ease.linear);
  }
  protected onMove(p: PointerInfo) {
    if (!this.dragging) return;
    const h = this.hit(p);
    if (h) this.advance(h);
  }
  protected onUp() { this.dragging = false; }

  private advance(h: THREE.Vector3) {
    if (!this.pts.length || !this.strokeDone) return;
    // 只能往前走一小段，避免直接跳到終點
    let best = -1;
    for (let k = this.at; k <= Math.min(this.at + 7, this.pts.length - 1); k++) if (Math.hypot(h.x - this.pts[k].x, h.y - this.pts[k].y) < 0.62) best = k;
    if (best < 0) {
      if (Math.hypot(h.x - this.pts[this.at].x, h.y - this.pts[this.at].y) > 1.5) { this.dragging = false; this.strays++; void this.nudge(); }
      return;
    }
    this.at = best;
    if (this.ink) this.ink.count = this.at + 1;
    this.placeBug();
    if (this.at >= this.pts.length - 2) { this.dragging = false; this.strokeDone(); }
  }

  solution(): Step[] {
    if (!this.pts.length || !this.strokeDone) return [];
    const probe = new THREE.Object3D();
    return [{ drag: this.pts.map((p) => { probe.position.copy(p); return this.screenOf(probe); }) }];
  }
}
