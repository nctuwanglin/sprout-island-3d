import * as THREE from "three";
import { audio } from "../core/audio";
import { COLORS, MIXES, SCALE, SOLFEGE, SONGS } from "../content/lessons";
import { textPlane } from "../core/text";
import { box, cached, cyl, grp, sph } from "../models/kit";
import { Stage, type Step } from "./stage";
import { ease, pickSkillsFor, sample, shuffle } from "./util";

const BARS = ["#ee4452", "#ff9330", "#ffd23d", "#6ec85c", "#45b8d8", "#4a76e0", "#9257cf", "#ff8fb8"];

export class Xylophone extends Stage {
  rounds = this.ctx.level === 2 ? 3 : 4;
  private bars: THREE.Group[] = [];
  private seq: number[] = [];
  private pos = -1;
  private onHit: (n: number) => void = () => {};
  private songs = shuffle(SONGS);

  async round(i: number) {
    const lv = this.ctx.level, n = lv === 0 ? 5 : 8;
    const gap = 0.95;
    this.fit(n * gap + 0.6, 5, 2.1);
    const frame = cached(`xylo-${n}`, () => grp([0.9, 2.9].map((y) => box(n * gap + 0.5, 0.22, 0.3, "#c98d5a", { p: [0, y, -0.1] }))));
    this.root.add(frame);
    this.bars = Array.from({ length: n }, (_, k) => {
      const len = 3.5 - k * 0.2;
      const g = new THREE.Group();
      g.add(cached(`bar-${k}`, () => grp([box(0.8, len, 0.26, BARS[k], {}, 0.12), ...[1, -1].map((s) => sph(0.08, "#fff3dc", { p: [0, s * (len / 2 - 0.3), 0.14] }, 10))])));
      const t = textPlane(SOLFEGE[k], { color: "#ffffff", outline: "#3b3350", height: 0.62 });
      t.position.set(0, 0, 0.18);
      g.add(t);
      g.position.set((k - (n - 1) / 2) * gap, 1.95, 0.15);
      this.root.add(g);
      this.addTap(g, () => { this.play(k); this.onHit(k); }, { cy: 0, r: 0.48 });
      // 長條的上下段也要點得到
      for (const dy of [-1.1, 1.1]) this.addTap(g, () => { this.play(k); this.onHit(k); }, { cy: dy, r: 0.48 });
      return g;
    });
    if (lv === 2) return this.song(i);
    const len = [[2, 2, 3, 3], [3, 3, 4, 5]][lv][i];
    this.seq = Array.from({ length: len }, () => Math.floor(Math.random() * n));
    await this.ask("聽一聽，再跟著敲", "聽一聽，記住順序，再跟著敲。");
    let misses = 0;
    for (;;) {
      this.pos = -1;
      await this.tl.wait(0.35);
      for (const k of this.seq) { this.play(k); await this.tl.wait(0.62); }
      this.ctx.hud.prompt("換你敲！");
      const good = await new Promise<boolean>((done) => {
        this.pos = 0;
        this.onHit = (k) => {
          if (this.pos < 0) return;
          if (k !== this.seq[this.pos]) { this.pos = -1; this.onHit = () => {}; done(false); return; }
          if (++this.pos === this.seq.length) { this.pos = -1; this.onHit = () => {}; done(true); }
        };
      });
      if (good) break;
      misses++;
      await this.tl.wait(0.5);
      this.ctx.hud.toast("再聽一次！");
      await Promise.race([audio.say("沒關係，再聽一次。"), this.tl.wait(3)]);
    }
    this.record(misses === 0, `記住 ${len} 個音`);
    await this.tl.wait(0.4);
    await this.cheer(this.bars[Math.floor(n / 2)], 1, "敲得真好聽！");
  }

  private async song(i: number) {
    const s = this.songs[i];
    this.seq = s.notes;
    void this.ask(`跟著亮光彈「${s.name}」`, `我們來彈${s.name}，敲會跳的那一條。`);
    let misses = 0;
    this.pos = 0;
    await new Promise<void>((done) => {
      this.onHit = (k) => {
        if (k !== this.seq[this.pos]) { misses++; return; }
        if (++this.pos === this.seq.length) { this.pos = -1; done(); }
      };
    });
    this.onHit = () => {};
    this.record(misses <= 2, s.name);
    await this.tl.wait(0.5);
    for (const k of this.seq) { this.play(k); await this.tl.wait(0.34); }
    await this.cheer(this.bars[4], 1, `你會彈${s.name}了！`);
  }

  private play(k: number) {
    audio.mallet(SCALE[k]);
    const b = this.bars[k];
    void this.tl.tween(0.3, (q) => { b.position.z = 0.15 + Math.sin(q * Math.PI) * 0.35; b.scale.setScalar(1 + Math.sin(q * Math.PI) * 0.09); }, ease.linear);
    this.burstAt(b.position.clone().add(new THREE.Vector3(0, 1.4, 0.4)), 3);
  }
  protected tick(_dt: number, time: number) {
    if (this.ctx.level !== 2 || this.pos < 0) return;
    this.bars.forEach((b, k) => { b.position.y = 1.95 + (k === this.seq[this.pos] ? Math.abs(Math.sin(time * 5)) * 0.35 : 0); });
  }
  solution(): Step[] { return this.pos >= 0 ? [this.screenOf(this.bars[this.seq[this.pos]], 0)] : []; }
}

export class ColorMix extends Stage {
  private mixes = pickSkillsFor(this.ctx, MIXES, (m) => COLORS[m.out].zh, 5);

  private bucket(color: string, at: THREE.Vector3, i: number) {
    this.pad(at, 0.82);
    const g = new THREE.Group();
    g.add(cached(`bucket-${color}`, () => grp([cyl(0.62, 0.5, 0.95, "#dfe3ee", { p: [0, 0.48, 0] }, 30), cyl(0.64, 0.64, 0.1, "#c3c8d8", { p: [0, 0.94, 0] }, 30), cyl(0.56, 0.56, 0.08, COLORS[color].hex, { p: [0, 0.97, 0] }, 30), box(0.66, 0.5, 0.2, COLORS[color].hex, { p: [0, 0.48, 0.5] }, 0.1), cyl(0.09, 0.09, 0.4, COLORS[color].hex, { p: [0.3, 0.76, 0.52] })])));
    g.position.copy(at);
    this.root.add(g);
    this.popIn(g, i * 0.08);
    return g;
  }
  /** 會變色的果凍怪。 */
  private jelly(color: string, size = 1) {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: COLORS[color]?.hex ?? "#ffffff", roughness: 0.3 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 22), skin);
    body.scale.set(1.08, 0.95, 0.95);
    body.position.y = 0.88;
    body.castShadow = true;
    g.add(body, cached("jelly-face", () => grp([...[-1, 1].flatMap((s) => [sph(0.21, "#ffffff", { p: [s * 0.32, 1.08, 0.78] }), sph(0.12, "#2f2a3a", { p: [s * 0.32, 1.08, 0.94] }), sph(0.04, "#ffffff", { p: [s * 0.32 + 0.04, 1.14, 1.04] }, 8), sph(0.13, "#ff9eae", { p: [s * 0.62, 0.8, 0.7], s: [1, 0.6, 0.4] })]), sph(0.13, "#7a2b3c", { p: [0, 0.76, 0.9], s: [1.2, 0.9, 0.5] })])));
    g.scale.setScalar(size);
    g.userData.skin = skin;
    return g;
  }
  private async dye(j: THREE.Group, to: string) {
    const skin = j.userData.skin as THREE.MeshStandardMaterial;
    const a = skin.color.clone(), b = new THREE.Color(COLORS[to].hex);
    void this.jump(j, 0, 0.5);
    await this.tl.tween(0.8, (k) => skin.color.lerpColors(a, b, k));
  }

  async round(i: number) {
    const lv = this.ctx.level;
    if (lv === 0) {
      const keys = shuffle(["red", "yellow", "blue", "green", "orange", "purple", "pink", "white", "black"]);
      const target = keys[0], opts = shuffle(keys.slice(0, 3));
      const { pts, top } = this.layout(3, { base: 0.3, above: 2.6 });
      const j = this.jelly("sky", 1.05);
      (j.userData.skin as THREE.MeshStandardMaterial).color.set("#e4e7f2");
      j.position.set(0, top + 0.3, 0);
      this.root.add(j);
      this.perch(j, 2.6);
      const objs = opts.map((c, k) => ({ obj: this.bucket(c, pts[k], k), ok: c === target }));
      const col = COLORS[target];
      void this.ask(`果凍怪想變成${col.zh}`, `果凍怪想變成${col.zh}，請找出${col.zh}。`, { text: col.en, lang: "en" });
      await this.choose(objs, { skill: col.zh, hint: `${col.zh}，看看哪一桶是${col.zh}。` });
      audio.sfx.splash();
      await this.dye(j, target);
      await this.cheer(j, 1, col.zh, { text: col.en, lang: "en" });
      return;
    }
    const mix = this.mixes[i];
    if (lv === 1) {
      const { pts, top } = this.layout(3, { base: 0.3, above: 2.9 });
      const y = top + 0.3;
      const [a, b] = [mix.a, mix.b].map((c, k) => { const j = this.jelly(c, 0.85); j.position.set(k ? 1.35 : -1.35, y, 0); this.root.add(j); this.popIn(j, k * 0.15); return j; });
      const plus = textPlane("＋", { height: 1.1 }); plus.position.set(0, y + 0.8, 0.5); this.root.add(plus);
      const outs = shuffle([mix.out, ...sample(["orange", "green", "purple", "pink", "sky", "gray"].filter((c) => c !== mix.out && !(mix.out === "purple" && c === "gray")), 2)]);
      const objs = outs.map((c, k) => ({ obj: this.bucket(c, pts[k], k), ok: c === mix.out }));
      void this.ask(`${COLORS[mix.a].zh} ＋ ${COLORS[mix.b].zh} ＝ ？`, `${COLORS[mix.a].zh}加上${COLORS[mix.b].zh}，會變成什麼顏色？`);
      await this.choose(objs, { skill: COLORS[mix.out].zh, hint: mix.b === "white" ? "加了白色，顏色會變淺。" : `想想看，${COLORS[mix.out].zh}裡面好像藏著${COLORS[mix.a].zh}。` });
      plus.removeFromParent();
      await Promise.all([this.move(a, new THREE.Vector3(-0.2, y, 0), 0.5, 0.4), this.move(b, new THREE.Vector3(0.2, y, 0), 0.5, 0.4)]);
      audio.sfx.splash();
      a.removeFromParent();
      b.position.x = 0;
      b.scale.setScalar(1.1);
      await this.dye(b, mix.out);
      await this.cheer(b, 1, `${COLORS[mix.a].zh}加${COLORS[mix.b].zh}，變成${COLORS[mix.out].zh}！`);
      return;
    }
    // 第三級：從結果反推要用哪兩色
    const paints = shuffle([mix.a, mix.b, ...sample(["red", "yellow", "blue", "white", "black"].filter((c) => c !== mix.a && c !== mix.b), 2)]);
    const { pts, top } = this.layout(4, { base: 0.3, above: 2.6 });
    const want = this.jelly(mix.out, 0.95), me = this.jelly("sky", 0.95);
    (me.userData.skin as THREE.MeshStandardMaterial).color.set("#e4e7f2");
    want.position.set(-1.35, top + 0.3, 0); me.position.set(1.35, top + 0.3, 0);
    this.root.add(want, me);
    const eq = textPlane("→", { height: 1 }); eq.position.set(0, top + 1.1, 0.4); this.root.add(eq);
    const objs = paints.map((c, k) => ({ c, obj: this.bucket(c, pts[k], k), ok: c === mix.a || c === mix.b }));
    void this.ask(`用哪兩色調出${COLORS[mix.out].zh}？`, `要用哪兩種顏色，才能調出${COLORS[mix.out].zh}？`);
    let first = true, live = objs;
    for (let k = 0; k < 2; k++) {
      let hit: (typeof objs)[number] | null = null;
      const spy = live.filter((o) => o.ok);
      first = (await this.chooseQuiet(live, mix.b === "white" ? `${COLORS[mix.out].zh}淺淺的，好像加了白色。` : "想一想，兩個顏色混在一起會變成什麼。", (obj) => (hit = spy.find((o) => o.obj === obj) ?? null))) && first;
      const used = hit ?? spy[0];
      live = live.filter((o) => o !== used);
      audio.sfx.splash();
      await this.move(used.obj, new THREE.Vector3(1.35, top + 1.9, 0.2), 0.45, 0.4, 0.5);
      used.obj.visible = false;
      await this.dye(me, k === 0 ? used.c : mix.out);
    }
    this.record(first, COLORS[mix.out].zh);
    await this.cheer(me, 1, `${COLORS[mix.a].zh}加${COLORS[mix.b].zh}，就是${COLORS[mix.out].zh}！`);
  }

  private mute = false;
  private last: THREE.Object3D | null = null;
  private async chooseQuiet(live: { obj: THREE.Object3D; ok: boolean }[], hint: string, hit: (o: THREE.Object3D | null) => void) {
    this.mute = true;
    const ok = await this.choose(live, { hint });
    this.mute = false;
    hit(this.last);
    return ok;
  }
  addTap(obj: THREE.Object3D, fn: () => void, o: { cy?: number; r?: number; ok?: boolean } = {}) {
    return super.addTap(obj, () => { this.last = obj; fn(); }, o);
  }
  record(first: boolean, skill?: string) { if (!this.mute) super.record(first, skill); }
}
