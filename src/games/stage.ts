import * as THREE from "three";
import { audio, type Speech } from "../core/audio";
import { disposeScene, ease, pick, rand, Timeline, type PointerInfo, type View } from "../core/engine";
import { recordSkill, type Level, type Profile } from "../core/store";
import { textPlane, type TextOptions } from "../core/text";
import type { GameMeta, ZoneMeta } from "../content/games";
import { avatar, model } from "../models";
import { bake, box, cached, clayMaterial, cone, cyl, extrude, grp, instanced, sph, starPoints } from "../models/kit";
import type { Hud } from "../ui/hud";

export interface GameContext {
  meta: GameMeta;
  zone: ZoneMeta;
  level: Level;
  profile: Profile;
  hud: Hud;
  onDone(r: { firstTry: number; total: number }): void;
}
export interface Option {
  obj: THREE.Object3D;
  ok: boolean;
  /** 點擊判定的中心高度與半徑（世界座標） */
  cy?: number;
  r?: number;
  say?: Speech;
}
/** 自動測試的一步：點畫面、按按鈕或沿路徑拖曳。 */
export type Step = { x: number; y: number } | { dom: string } | { drag: { x: number; y: number }[] };
interface Tap { obj: THREE.Object3D; cy: number; r: number; fn: () => void; ok: boolean }
export interface ChooseOptions { skill?: string; hint: string | Speech; again?: () => void; keep?: boolean }

const PRAISE = ["答對了！", "好棒！", "太厲害了！", "就是這個！", "你好聰明！", "找到了！"];

export function gradientTexture(top: string, bottom: string) {
  const c = document.createElement("canvas");
  c.width = 4; c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(0.75, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function addLights(scene: THREE.Scene, span = 9, shadowSize = 1024) {
  scene.add(new THREE.HemisphereLight("#ffffff", "#e0cfe8", 2.1));
  const sun = new THREE.DirectionalLight("#fff1d8", 2.5);
  sun.position.set(-5, 11, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: 60 });
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  return sun;
}

/** 所有遊戲共用的舞台：布景、鏡頭、點選判定、出題節奏與鼓勵回饋。 */
export abstract class Stage implements View {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  tl = new Timeline();
  root = new THREE.Group();
  hero: THREE.Group;
  guide: THREE.Group;
  rounds = 5;
  /** 直式畫面需要放很寬的東西時，把選項放大，手指才好按 */
  protected optionScale = 1;
  protected pitch = 0.16;
  protected sun: THREE.DirectionalLight;
  protected frame = { w: 8, h: 6, cy: 2.5 };
  protected w = 1;
  protected h = 1;
  protected time = 0;
  private taps: Tap[] = [];
  private firstTry = 0;
  private asked = 0;
  private idle = 0;
  private arrow: THREE.Object3D;
  private arrowOn: THREE.Object3D | null = null;
  private arrowDy = 0;
  private question: (string | Speech)[] = [];
  private alive = true;
  private floaters: { o: THREE.Object3D; y: number; a: number; p: number }[] = [];

  constructor(protected ctx: GameContext) {
    const { zone, profile } = ctx;
    this.scene.background = gradientTexture(...zone.sky);
    this.sun = addLights(this.scene);
    this.scene.add(this.root);
    this.hero = avatar(profile.avatar, 1.9);
    this.guide = new THREE.Group();
    this.guide.add(model(zone.guide, 1.8));
    this.scene.add(this.hero, this.guide);
    this.arrow = bake(grp([cone(0.3, 0.45, "#ffcf3d", { p: [0, 0, 0], r: [Math.PI, 0, 0] }), cyl(0.12, 0.12, 0.4, "#ffcf3d", { p: [0, 0.35, 0] })]), false);
    this.arrow.visible = false;
    this.scene.add(this.arrow);
    this.scenery(zone);
    ctx.hud.onRepeat = () => this.repeat();
  }

  private scenery(zone: ZoneMeta) {
    const ground = bake(grp([
      cyl(30, 28, 1.4, zone.ground, { p: [0, -0.7, 11] }, 72),
    ]));
    this.scene.add(ground);
    const spots = (n: number, seed: number) => Array.from({ length: n }, (_, i) => {
      const a = Math.PI * (0.02 + (0.96 * (i + 0.5)) / n) + Math.sin(i * seed) * 0.05;
      const r = 13.2 + Math.sin(i * 7.3 + seed) * 1.7;
      return { x: Math.cos(a) * r, y: 0, z: -4 - Math.sin(a) * r * 0.85, s: 2.6 + Math.sin(i * 3.1 + seed) * 0.6, r: i * 1.7 };
    });
    const sets: Record<string, [string, () => THREE.Object3D][]> = {
      english: [["tree", () => model("tree", 1)], ["forest", () => model("forest", 1)]],
      math: [["shell", () => model("shell", 0.5)], ["palm", palm]],
      zhuyin: [["forest", () => model("forest", 1)], ["mountain", () => model("mountain", 1.7)]],
      science: [["tree", () => model("tree", 1)], ["mushroom", () => model("mushroom", 0.7)]],
      logic: [["pillar", pillar], ["crystal", crystal]],
      art: [["flower", () => model("flower", 0.9)], ["lolly", lolly]],
    };
    sets[zone.id].forEach(([key, b], i) => this.scene.add(instanced(`dec-${key}-${zone.id}`, b, spots(9, i * 2.7 + 1.3).filter((_, k) => (k + i) % 2 === 0 || i === 0))));
    const tufts = Array.from({ length: 26 }, (_, i) => ({ x: Math.sin(i * 12.9) * 11, y: 0, z: -2 - Math.abs(Math.cos(i * 4.7)) * 8, s: 0.35 + (i % 3) * 0.1, r: i }));
    this.scene.add(instanced(`tuft-${zone.id}`, () => model(zone.id === "math" ? "shell" : "grass", 1), tufts));
    for (let i = 0; i < 5; i++) {
      const c = model("cloud", rand(2.4, 4));
      c.castShadow = false;
      c.position.set(-16 + i * 8 + rand(-1, 1), rand(8, 11.5), -20);
      this.scene.add(c);
      this.float(c, 0.25, i);
    }
  }

  // ---- 生命週期 ----
  async start() {
    this.ctx.hud.progress(0, this.rounds);
    await this.tl.wait(0.35);
    await this.intro();
    for (let i = 0; i < this.rounds; i++) {
      this.clear();
      await this.round(i);
      this.ctx.hud.progress(i + 1, this.rounds);
    }
    this.alive = false;
    this.ctx.onDone({ firstTry: this.firstTry, total: Math.max(1, this.asked) });
  }
  protected async intro(): Promise<void> {}
  abstract round(i: number): Promise<void>;

  clear() {
    this.taps = [];
    this.point(null);
    this.floaters = this.floaters.filter((f) => !this.root.getObjectById(f.o.id));
    disposeScene(this.root);
    this.root.clear();
  }

  dispose() {
    this.alive = false;
    audio.stop();
    (this.scene.background as THREE.Texture).dispose();
    disposeScene(this.scene);
    this.sun.shadow.map?.dispose();
  }

  update(dt: number, time: number) {
    this.time = time;
    this.tl.update(dt);
    this.idle += dt;
    if (this.idle > 14 && this.alive && this.taps.length) {
      this.idle = 0;
      this.repeat();
      const right = this.taps.find((t) => t.ok);
      if (right && this.ctx.level === 0) this.point(right.obj, right.cy + right.r);
    }
    const breathe = (g: THREE.Object3D, p: number) => { g.scale.y = g.scale.x * (1 + Math.sin(time * 2.6 + p) * 0.025); g.rotation.z = Math.sin(time * 1.3 + p) * 0.03; };
    breathe(this.hero, 0);
    breathe(this.guide, 2);
    for (const f of this.floaters) f.o.position.y = f.y + Math.sin(time * 1.4 + f.p) * f.a;
    if (this.arrowOn) {
      this.arrowOn.getWorldPosition(this.arrow.position);
      this.arrow.position.y += this.arrowDy + 0.45 + Math.abs(Math.sin(time * 4)) * 0.3;
      this.arrow.position.z += 0.3;
    }
    this.tick(dt, time);
  }
  protected tick(_dt: number, _time: number) {}

  // ---- 鏡頭 ----
  get portrait() { return this.h > this.w; }

  /** 指定要完整看到的範圍（寬、高、中心高度），鏡頭自動配合螢幕比例。 */
  fit(w: number, h: number, cy = h / 2) {
    this.frame = { w, h, cy };
    this.resize(this.w, this.h);
  }

  resize(w: number, h: number) {
    this.w = w; this.h = h;
    const { w: fw, h: fh, cy } = this.frame;
    const portrait = h > w;
    const top = this.ctx.hud.reserveTop(), bottom = this.ctx.hud.reserveBottom();
    const cam = this.camera;
    cam.aspect = w / h;
    const t = Math.tan((cam.fov * Math.PI) / 360);
    const usable = Math.max(0.35, (h - top - bottom) / h);
    // 橫式兩側留位置給角色，直式角色站在前面
    const wide = portrait ? fw + 0.6 : fw + 3.6;
    const tall = portrait ? fh + 2.4 : fh + 0.5;
    const dist = Math.max(tall / 2 / (t * usable), wide / 2 / (t * cam.aspect));
    const pitch = this.pitch;
    const midY = portrait ? cy - 1.2 : cy;
    cam.position.set(0, midY + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
    cam.lookAt(0, midY, 0);
    cam.setViewOffset(w, h, 0, -(top - bottom) / 2, w, h);
    cam.updateProjectionMatrix();
    if (portrait) {
      // 固定站在畫面左下、右下角，永遠不會擋住題目
      cam.updateMatrixWorld();
      const near = dist * 0.5, size = (near * t * 2 * Math.min(118, h * 0.16)) / h / 1.9;
      const footY = -1 + (2 * (bottom + 12)) / h;
      for (const [who, x] of [[this.guide, -0.7], [this.hero, 0.7]] as const) {
        const dir = new THREE.Vector3(x, footY, 0.5).unproject(cam).sub(cam.position).normalize();
        who.position.copy(cam.position).addScaledVector(dir, near);
        who.scale.setScalar(size);
      }
    } else {
      this.guide.position.set(-fw / 2 - 0.95, 0, 0);
      this.hero.position.set(fw / 2 + 0.95, 0, 0);
      this.guide.scale.setScalar(1); this.hero.scale.setScalar(1);
    }
    for (const who of [this.guide, this.hero]) who.traverse((o) => { o.castShadow = !portrait; });
    this.guide.rotation.y = 0.45;
    this.hero.rotation.y = -0.45;
  }

  /** n 個選項的位置；base 是最下排高度。回傳後鏡頭已調整好。 */
  layout(n: number, o: { gap?: number; rowGap?: number; base?: number; above?: number; maxCols?: number } = {}) {
    const { gap = 2.1, base = 0, above = 0 } = o;
    const rowGap = o.rowGap ?? gap;
    const max = o.maxCols ?? (this.portrait ? (n === 4 ? 2 : 3) : 6);
    const cols = Math.min(n, max), rows = Math.ceil(n / cols);
    const pts = Array.from({ length: n }, (_, i) => {
      const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), c = i - r * cols;
      return new THREE.Vector3((c - (inRow - 1) / 2) * gap, base + (rows - 1 - r) * rowGap, 0);
    });
    this.fit(Math.max(cols * gap, 5), base + rows * rowGap + above);
    return { pts, top: base + rows * rowGap };
  }

  // ---- 說話 ----
  ask(text: string, ...speech: (string | Speech)[]) {
    this.question = speech.length ? speech : [text];
    this.idle = 0;
    this.ctx.hud.prompt(text);
    return audio.say(...this.question);
  }
  repeat() {
    if (this.alive && this.question.length) void audio.say(...this.question);
  }

  // ---- 互動 ----
  addTap(obj: THREE.Object3D, fn: () => void, o: { cy?: number; r?: number; ok?: boolean } = {}) {
    const tap: Tap = { obj, fn, cy: o.cy ?? 0.75, r: o.r ?? 0.95, ok: o.ok ?? false };
    this.taps.push(tap);
    return () => { this.taps = this.taps.filter((t) => t !== tap); };
  }
  clearTaps() { this.taps = []; }

  screenOf(obj: THREE.Object3D, cy = 0): { x: number; y: number; z: number } {
    const v = obj.getWorldPosition(new THREE.Vector3());
    v.y += cy;
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, z: v.z };
  }
  protected unitPx() {
    return this.h / (2 * this.camera.position.length() * Math.tan((this.camera.fov * Math.PI) / 360));
  }

  pointerDown(p: PointerInfo) {
    this.idle = 0;
    const px = this.unitPx();
    let best: Tap | null = null, bestD = Infinity;
    for (const t of this.taps) {
      const s = this.screenOf(t.obj, t.cy);
      const d = Math.hypot(s.x - p.x, s.y - p.y) / Math.max(t.r * px, 34);
      if (d < 1.1 && d < bestD) { best = t; bestD = d; }
    }
    if (best) best.fn();
    else this.onDown(p);
  }
  pointerMove(p: PointerInfo) { this.idle = 0; this.onMove(p); }
  pointerUp(p: PointerInfo) { this.onUp(p); }
  protected onDown(_p: PointerInfo) {}
  protected onMove(_p: PointerInfo) {}
  protected onUp(_p: PointerInfo) {}

  /** 自動測試用：目前應該做什麼。 */
  solution(): Step[] {
    const t = this.taps.find((x) => x.ok);
    return t ? [this.screenOf(t.obj, t.cy)] : [];
  }

  /** 讓孩子選到對為止。答錯不扣分：第一次提示，第二次用箭頭示範。回傳是否第一次就答對。 */
  choose(options: Option[], o: ChooseOptions): Promise<boolean> {
    let misses = 0, busy = false;
    this.point(null);
    return new Promise((resolve) => {
      this.clearTaps();
      const live = new Set(options);
      for (const opt of options) {
        const cy = (opt.cy ?? 0.75) * this.optionScale, r = (opt.r ?? 0.95) * this.optionScale;
        this.addTap(opt.obj, async () => {
          if (busy || !live.has(opt)) return;
          if (opt.ok) {
            this.point(null);
            this.clearTaps();
            this.record(misses === 0, o.skill);
            resolve(misses === 0);
            return;
          }
          misses++;
          busy = true;
          audio.sfx.oops();
          const x = opt.obj.position.x;
          await this.tl.tween(0.45, (k) => { opt.obj.position.x = x + Math.sin(k * Math.PI * 5) * 0.14 * (1 - k); }, ease.linear);
          busy = false;
          if (misses >= 2) {
            const right = options.find((q) => q.ok)!;
            this.point(right.obj, ((right.cy ?? 0.75) + (right.r ?? 0.95)) * this.optionScale);
            void audio.say("一起看看，答案在箭頭這裡。", ...this.question.slice(-1));
          } else {
            void audio.say(o.hint);
            if (typeof o.hint === "string") this.ctx.hud.toast(o.hint);
            else this.ctx.hud.toast(o.hint.text);
          }
        }, { cy, r, ok: opt.ok });
      }
    });
  }

  record(first: boolean, skill?: string) {
    this.asked++;
    if (first) this.firstTry++;
    if (skill) recordSkill(this.ctx.profile, `${this.ctx.meta.id}:${skill}`, first);
  }

  point(obj: THREE.Object3D | null, dy = 1.6) {
    this.arrowOn = obj;
    this.arrowDy = dy;
    this.arrow.visible = !!obj;
  }

  /** 答對的慶祝：音效、星星、角色跳起來，再說出答案。 */
  async cheer(at: THREE.Object3D | null, cy = 0.8, ...say: (string | Speech)[]) {
    audio.sfx.good();
    if (at) this.burst(at, cy);
    void this.jump(this.hero);
    void this.jump(this.guide, 0.1);
    this.ctx.hud.toast(pick(PRAISE), true);
    await this.tl.wait(0.45);
    if (say.length) await Promise.race([audio.say(...say), this.tl.wait(6)]);
    await this.tl.wait(0.35);
  }

  async jump(o: THREE.Object3D, delay = 0, height = 0.7 * Math.min(1, o.scale.x)) {
    const y = o.position.y;
    if (o.userData.jumping) return;
    o.userData.jumping = true;
    if (delay) await this.tl.wait(delay);
    await this.tl.tween(0.5, (k) => { o.position.y = y + Math.sin(k * Math.PI) * height; }, ease.linear);
    o.position.y = y;
    o.userData.jumping = false;
  }

  burst(at: THREE.Object3D, cy = 0.8, n = 14) {
    const c = at.getWorldPosition(new THREE.Vector3());
    c.y += cy;
    this.burstAt(c, n);
  }
  burstAt(c: THREE.Vector3, n = 14) {
    const cols = ["#ffcf3d", "#ff7d8e", "#6fc7f5", "#8fd65f", "#c79af5"];
    for (let i = 0; i < n; i++) {
      const col = cols[i % cols.length];
      const s = cached(`spark-${col}`, () => extrude(starPoints(0.5, 0.25), 0.12, col));
      s.castShadow = false;
      const v = new THREE.Vector3(rand(-1, 1), rand(0.2, 1.6), rand(0.1, 0.9)).multiplyScalar(rand(1.4, 2.6));
      this.scene.add(s);
      const size = rand(0.22, 0.42);
      void this.tl.tween(rand(0.7, 1.1), (k) => {
        s.position.set(c.x + v.x * k, c.y + v.y * k - 2.4 * k * k, c.z + v.z * k);
        s.rotation.set(k * 4, k * 5, k * 3);
        s.scale.setScalar(Math.max(0.001, size * (1 - k * k)));
      }, ease.linear).then(() => s.removeFromParent());
    }
  }

  // ---- 動畫小工具 ----
  float(o: THREE.Object3D, a = 0.08, p = rand(0, 6)) { this.floaters.push({ o, y: o.position.y, a, p }); }
  unfloat(o: THREE.Object3D) { this.floaters = this.floaters.filter((f) => f.o !== o); }

  popIn(o: THREE.Object3D, delay = 0) {
    const s = o.scale.clone();
    o.scale.setScalar(0.001);
    void this.tl.wait(Math.max(0.01, delay)).then(() => this.tl.tween(0.45, (k) => o.scale.copy(s).multiplyScalar(Math.max(0.001, k)), ease.back));
  }

  async move(o: THREE.Object3D, to: THREE.Vector3, dur = 0.6, arc = 1, scale?: number) {
    this.unfloat(o);
    const from = o.position.clone(), s0 = o.scale.x;
    await this.tl.tween(dur, (k) => {
      o.position.lerpVectors(from, to, k);
      o.position.y += Math.sin(k * Math.PI) * arc;
      if (scale) o.scale.setScalar(s0 + (scale - s0) * k);
    });
  }

  /** 圓潤積木，正面寫字。 */
  block(text: string, color: string, o: { size?: number; font?: TextOptions["font"]; ink?: string; w?: number } = {}) {
    const size = o.size ?? 1.3, w = o.w ?? size;
    const g = new THREE.Group();
    const body = cached(`block-${color}-${size}-${w}`, () => box(w, size, 0.5, color, {}, 0.18));
    body.position.y = size / 2;
    const face = cached(`face-${size}-${w}`, () => box(w * 0.82, size * 0.82, 0.08, "#fffaf0", {}, 0.12));
    face.castShadow = false;
    face.position.set(0, size / 2, 0.24);
    const label = textPlane(text, { font: o.font, color: o.ink ?? "#3b3350", height: size * 0.86, aspect: (w * 0.8) / (size * 0.86) });
    label.position.set(0, size / 2, 0.3);
    g.add(body, face, label);
    g.userData.label = label;
    return g;
  }

  /** 讓題目圖案站在一朵雲上。 */
  perch(o: THREE.Object3D, size = 2.3) {
    const c = model("cloud", size);
    c.scale.y *= 0.62;
    c.position.copy(o.position).add(new THREE.Vector3(0, -0.42 * size * 0.62, -0.15));
    c.castShadow = false;
    this.root.add(c);
    this.popIn(c);
    return c;
  }

  /** 漂浮小台子，選項站在上面。 */
  pad(at: THREE.Vector3, r = 0.8) {
    const p = cached(`pad-${this.ctx.zone.id}-${r}`, () => grp([cyl(r, r * 0.92, 0.16, "#fff3dc", { p: [0, -0.08, 0] }, 30), cyl(r * 0.86, r * 0.35, 0.22, this.ctx.zone.color, { p: [0, -0.26, 0] }, 24)]));
    p.position.copy(at);
    this.root.add(p);
    return p;
  }

  /** 小看板（題目用）。 */
  sign(text: string, at: THREE.Vector3, o: TextOptions = {}) {
    const m = textPlane(text, { height: 1.5, bg: "#fffaf0", border: this.ctx.zone.color, pad: 34, ...o });
    m.position.copy(at);
    this.root.add(m);
    return m;
  }

  /** 物件選項：小台子＋模型。 */
  modelOption(key: string, at: THREE.Vector3, size = 1.45, i = 0) {
    this.pad(at, 0.82).scale.setScalar(this.optionScale);
    const g = new THREE.Group();
    g.add(model(key, size));
    g.scale.setScalar(this.optionScale);
    g.position.copy(at);
    this.root.add(g);
    this.popIn(g, i * 0.08);
    return g;
  }
  blockOption(text: string, at: THREE.Vector3, i = 0, o: Parameters<Stage["block"]>[2] = {}) {
    this.pad(at, 0.82).scale.setScalar(this.optionScale);
    const colors = ["#ff8a7a", "#5bb7f0", "#ffc04d", "#8fd06a", "#b98cf0", "#ff9fc4"];
    const g = this.block(text, colors[i % colors.length], o);
    g.scale.setScalar(this.optionScale);
    g.position.copy(at);
    this.root.add(g);
    this.popIn(g, i * 0.08);
    return g;
  }
}

const palm = () => grp([cyl(0.05, 0.08, 1, "#b98a5a", { p: [0, 0.5, 0], r: [0, 0, 0.1] }, 8), ...Array.from({ length: 7 }, (_, i) => sph(0.28, "#5fb552", { p: [Math.cos(i * 0.9) * 0.27 - 0.05, 1.02, Math.sin(i * 0.9) * 0.27], s: [1.3, 0.22, 0.5], r: [0, -i * 0.9, -0.35] }, 10)), sph(0.07, "#8c5b3a", { p: [0.03, 0.93, 0.07] })]);
const pillar = () => grp([box(0.5, 0.14, 0.5, "#e8ddf7", { p: [0, 0.07, 0] }), cyl(0.17, 0.19, 0.8, "#d8caee", { p: [0, 0.52, 0] }, 12), box(0.46, 0.13, 0.46, "#e8ddf7", { p: [0, 0.97, 0] })]);
const crystal = () => grp([[0, 0.45, 1], [0.2, 0.28, 0.6], [-0.2, 0.25, 0.55]].map(([x, y, s]) => grp([cone(0.17, 0.5, "#8fd3f5", { p: [0, 0.2, 0] }, 6), cone(0.17, 0.4, "#b9e6fb", { p: [0, -0.24, 0], r: [Math.PI, 0, 0] }, 6)], { p: [x, y, 0], s })));
const lolly = () => grp([cyl(0.035, 0.035, 0.7, "#ffffff", { p: [0, 0.35, 0] }, 8), cyl(0.27, 0.27, 0.12, "#ffcf3d", { p: [0, 0.85, 0], r: [Math.PI / 2, 0, 0] }, 26), cyl(0.18, 0.18, 0.14, "#ff7d8e", { p: [0, 0.85, 0], r: [Math.PI / 2, 0, 0] }, 26), cyl(0.09, 0.09, 0.16, "#ffffff", { p: [0, 0.85, 0], r: [Math.PI / 2, 0, 0] }, 26)]);

/** 半透明材質（水、泡泡）。 */
export const glass = (color: string, opacity: number) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.15, metalness: 0, depthWrite: false });
export { clayMaterial };
