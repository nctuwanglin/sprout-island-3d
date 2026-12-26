import * as THREE from "three";
import { audio } from "../core/audio";
import { disposeScene, ease, rand, Timeline, type PointerInfo, type View } from "../core/engine";
import type { Profile } from "../core/store";
import type { Word } from "../content/words";
import { addLights, gradientTexture } from "../games/stage";
import { model } from "../models";
import { bake, box, cached, cyl, grp } from "../models/kit";

/** 圖鑑：一次看一個模型，可以用手指轉動。 */
export class Showcase implements View {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.5, 60);
  private tl = new Timeline();
  private holder = new THREE.Group();
  private spin = 0.5;
  private drag: number | null = null;
  constructor() {
    this.scene.background = gradientTexture("#7cc4f2", "#fdf3d8");
    addLights(this.scene, 4);
    this.scene.add(bake(grp([cyl(1.9, 2.1, 0.35, "#fff3dc", { p: [0, -0.18, 0] }, 40), cyl(1.6, 1.6, 0.06, "#ffcf7a", { p: [0, 0.02, 0] }, 40)])), this.holder);
  }
  show(w: Word) {
    this.holder.clear();
    const m = model(w.key, 2.7);
    m.position.y = 0.05;
    this.holder.add(m);
    this.holder.rotation.y = 0;
    void this.tl.tween(0.5, (k) => this.holder.scale.setScalar(Math.max(0.01, k)), ease.back);
  }
  bounce() {
    void this.tl.tween(0.5, (k) => { this.holder.position.y = Math.sin(k * Math.PI) * 0.6; }, ease.linear);
  }
  pointerDown(p: PointerInfo) { this.drag = p.x; }
  pointerMove(p: PointerInfo) { if (this.drag !== null) { this.holder.rotation.y += (p.x - this.drag) * 0.012; this.drag = p.x; } }
  pointerUp() { this.drag = null; }
  update(dt: number) { this.tl.update(dt); if (this.drag === null) this.holder.rotation.y += dt * this.spin; }
  resize(w: number, h: number) {
    const portrait = h > w;
    this.camera.aspect = w / h;
    // 介紹卡在直式時位於下方、橫式時位於右側
    this.camera.setViewOffset(w, h, portrait ? 0 : w * 0.19, portrait ? h * 0.17 : 0, w, h);
    const d = portrait ? Math.max(9.5, 4.6 / (2 * Math.tan(Math.PI / 12) * this.camera.aspect)) : 8.6;
    this.camera.position.set(0, 2.6, d);
    this.camera.lookAt(0, 1.3, 0);
    this.camera.updateProjectionMatrix();
  }
  dispose() { (this.scene.background as THREE.Texture).dispose(); disposeScene(this.scene); }
}

const N = 6, CELL = 1.7;
/** 我的花園：把解鎖的東西擺在 6×6 的草地上。 */
export class Garden implements View {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.5, 90);
  selected: string | null = null;
  erasing = false;
  private tl = new Timeline();
  private island = new THREE.Group();
  private items = new Map<number, THREE.Group>();
  private down: { x: number; moved: boolean } | null = null;
  private hover: THREE.Mesh;

  constructor(private profile: Profile, private onChange: (msg?: string) => void) {
    this.scene.background = gradientTexture("#79cdf2", "#fdf6d8");
    addLights(this.scene, 9);
    const half = (N * CELL) / 2;
    const tiles: THREE.Object3D[] = [box(N * CELL + 1, 0.7, N * CELL + 1, "#c79a6c", { p: [0, -0.55, 0] }, 0.3), box(N * CELL + 0.8, 0.3, N * CELL + 0.8, "#8fd06a", { p: [0, -0.18, 0] }, 0.14)];
    for (let i = 0; i < N * N; i++) if ((Math.floor(i / N) + i) % 2) { const p = this.at(i); tiles.push(box(CELL * 0.96, 0.05, CELL * 0.96, "#a2dc7c", { p: [p.x, -0.02, p.z] }, 0.02)); }
    for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) { const t = -half - 0.2 + (i / 12) * (half * 2 + 0.4); if (s < 0) tiles.push(box(0.3, 0.55, 0.1, "#fffaf2", { p: [t, 0.2, s * (half + 0.22)] }, 0.05)); tiles.push(box(0.1, 0.55, 0.3, "#fffaf2", { p: [s * (half + 0.22), 0.2, t] }, 0.05)); }
    this.island.add(bake(grp(tiles)));
    for (let i = 0; i < 5; i++) { const c = model("cloud", rand(3, 5)); c.position.set(-14 + i * 7, rand(-7, -4), rand(-12, -4)); c.castShadow = false; this.scene.add(c); }
    this.hover = cached("g-hover", () => cyl(0.7, 0.7, 0.05, "#fff6c9", {}, 28));
    this.hover.castShadow = false;
    this.hover.visible = false;
    this.island.add(this.hover);
    this.scene.add(this.island);
    for (const g of profile.garden) this.put(g.cell, g.item, g.rot);
  }
  private at(cell: number) { return new THREE.Vector3(((cell % N) - (N - 1) / 2) * CELL, 0, (Math.floor(cell / N) - (N - 1) / 2) * CELL); }
  private put(cell: number, item: string, rot: number) {
    const g = new THREE.Group();
    g.add(model(item, ["tree", "forest", "house", "rocket", "plane", "igloo"].includes(item) ? 1.9 : 1.4));
    g.position.copy(this.at(cell));
    g.rotation.y = (rot * Math.PI) / 2;
    this.island.add(g);
    this.items.set(cell, g);
    return g;
  }
  private cellAt(p: PointerInfo) {
    this.island.updateMatrixWorld();
    const v = p.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!v) return -1;
    this.island.worldToLocal(v);
    const x = Math.floor(v.x / CELL + N / 2), z = Math.floor(v.z / CELL + N / 2);
    return x >= 0 && z >= 0 && x < N && z < N ? z * N + x : -1;
  }
  pointerDown(p: PointerInfo) { this.down = { x: p.x, moved: false }; }
  pointerMove(p: PointerInfo) {
    if (!this.down) return;
    if (Math.abs(p.x - this.down.x) > 14) this.down.moved = true;
    if (this.down.moved) { this.island.rotation.y += (p.x - this.down.x) * 0.008; this.down.x = p.x; }
  }
  pointerUp(p: PointerInfo) {
    const tap = this.down && !this.down.moved;
    this.down = null;
    if (!tap) return;
    const cell = this.cellAt(p);
    if (cell < 0) return;
    const existing = this.items.get(cell);
    const list = this.profile.garden;
    if (existing && this.erasing) {
      this.items.delete(cell);
      this.profile.garden = list.filter((g) => g.cell !== cell);
      audio.sfx.pop();
      void this.tl.tween(0.25, (k) => existing.scale.setScalar(Math.max(0.01, 1 - k))).then(() => existing.removeFromParent());
      this.onChange();
    } else if (existing) {
      const g = list.find((x) => x.cell === cell)!;
      g.rot = (g.rot + 1) % 4;
      const from = existing.rotation.y;
      audio.sfx.hop();
      void this.tl.tween(0.35, (k) => { existing.rotation.y = from + (k * Math.PI) / 2; existing.position.y = Math.sin(k * Math.PI) * 0.6; });
      this.onChange(g.item);
    } else if (this.selected && !this.erasing) {
      list.push({ cell, item: this.selected, rot: 0 });
      const o = this.put(cell, this.selected, 0);
      audio.sfx.slot();
      void this.tl.tween(0.45, (k) => o.scale.setScalar(Math.max(0.01, k)), ease.back);
      this.onChange(this.selected);
    }
  }
  update(dt: number, time: number) {
    this.tl.update(dt);
    let i = 0;
    for (const o of this.items.values()) o.scale.y = o.scale.x * (1 + Math.sin(time * 2.4 + i++) * 0.02);
  }
  resize(w: number, h: number) {
    const cam = this.camera;
    cam.aspect = w / h;
    const reserve = Math.min(200, h * 0.3);
    const usable = (h - reserve) / h;
    const t = Math.tan((cam.fov * Math.PI) / 360);
    const d = Math.max(6.3 / (t * cam.aspect), 5.2 / (t * usable));
    cam.position.set(0, d * 0.62, d * 0.8);
    cam.lookAt(0, 0.2, 0);
    cam.setViewOffset(w, h, 0, (reserve - 70) / 2, w, h);
    cam.updateProjectionMatrix();
  }
  /** 自動測試用 */
  screenOfCell(cell: number) {
    const v = this.island.localToWorld(this.at(cell)).project(this.camera);
    return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight };
  }
  dispose() { (this.scene.background as THREE.Texture).dispose(); disposeScene(this.scene); }
}
