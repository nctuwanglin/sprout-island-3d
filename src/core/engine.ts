import * as THREE from "three";

/** 一個可切換的 3D 畫面（島嶼世界、遊戲舞台、圖鑑…）。 */
export interface View {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(dt: number, time: number): void;
  resize(width: number, height: number): void;
  pointerDown?(p: PointerInfo): void;
  pointerMove?(p: PointerInfo): void;
  pointerUp?(p: PointerInfo): void;
  dispose(): void;
}

export interface PointerInfo {
  ndc: THREE.Vector2;
  x: number;
  y: number;
  ray: THREE.Raycaster;
}

export type Ease = (k: number) => number;
export const ease = {
  linear: (k: number) => k,
  inOut: (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2),
  out: (k: number) => 1 - (1 - k) ** 3,
  back: (k: number) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2,
  bounce: (k: number) => {
    const n = 7.5625, d = 2.75;
    if (k < 1 / d) return n * k * k;
    if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
    if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
    return n * (k -= 2.625 / d) * k + 0.984375;
  },
} satisfies Record<string, Ease>;

/**
 * 每個畫面自己的動畫時間軸。畫面關閉後時間軸不再推進，
 * 等待中的 await 就不會繼續，遊戲流程因此自然停止。
 */
export class Timeline {
  private items: { t: number; dur: number; fn: (k: number) => void; ease: Ease; done: () => void }[] = [];
  tween(dur: number, fn: (k: number) => void, e: Ease = ease.inOut): Promise<void> {
    fn(0);
    return new Promise((done) => this.items.push({ t: 0, dur, fn, ease: e, done }));
  }
  wait(seconds: number) {
    return this.tween(seconds, () => {});
  }
  update(dt: number) {
    const finished: (() => void)[] = [];
    this.items = this.items.filter((item) => {
      item.t += dt;
      const k = Math.min(1, item.t / item.dur);
      item.fn(item.ease(k));
      if (k >= 1) finished.push(item.done);
      return k < 1;
    });
    for (const done of finished) done();
  }
}

export class Engine {
  renderer: THREE.WebGLRenderer;
  view: View | null = null;
  time = 0;
  speed = 1;
  paused = false;
  private last = 0;
  private slowFrames = 0;
  private ratio: number;
  private ray = new THREE.Raycaster();
  private activePointer: number | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    window.addEventListener("resize", () => this.resize());
    canvas.addEventListener("pointerdown", (e) => {
      if (this.activePointer !== null) return;
      this.activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* 部分瀏覽器對合成事件會拒絕 */ }
      this.view?.pointerDown?.(this.info(e));
    });
    canvas.addEventListener("pointermove", (e) => {
      if (this.activePointer === e.pointerId) this.view?.pointerMove?.(this.info(e));
    });
    const up = (e: PointerEvent) => {
      if (this.activePointer !== e.pointerId) return;
      this.activePointer = null;
      this.view?.pointerUp?.(this.info(e));
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  setView(view: View) {
    const old = this.view;
    this.view = view;
    this.activePointer = null;
    this.resize();
    old?.dispose();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.view?.resize(w, h);
  }

  private info(e: PointerEvent): PointerInfo {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (this.view) {
      this.view.camera.updateMatrixWorld();
      this.ray.setFromCamera(ndc, this.view.camera);
    }
    return { ndc, x: e.clientX, y: e.clientY, ray: this.ray };
  }

  private frame(now: number) {
    const raw = (now - this.last) / 1000;
    this.last = now;
    if (this.paused || !this.view) return;
    const dt = Math.min(raw, 0.05) * this.speed;
    this.time += dt;
    this.view.update(dt, this.time);
    this.renderer.render(this.view.scene, this.view.camera);
    this.adapt(raw);
  }

  /** 舊平板跑不動時自動降低解析度，優先維持流暢。 */
  private adapt(raw: number) {
    if (raw > 0.3) return;
    this.slowFrames = raw > 0.03 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 90 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.5);
      this.renderer.setPixelRatio(this.ratio);
      this.slowFrames = 0;
      this.resize();
    }
  }
}

export function disposeScene(scene: THREE.Object3D) {
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData.shared) mesh.geometry.dispose();
    const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const m of mats) if (!m.userData.shared) m.dispose();
  });
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const sample = <T>(items: readonly T[], n: number) => shuffle(items).slice(0, n);
export const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];
