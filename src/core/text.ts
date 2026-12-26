import * as THREE from "three";

export const FONT = {
  ui: "Huninn, 'PingFang TC', 'Noto Sans TC', sans-serif",
  latin: "Andika, 'Comic Sans MS', sans-serif",
  kai: "'LXGW WenKai TC', 'BiauKai', 'Kaiti TC', serif",
};
export type FontName = keyof typeof FONT;

export async function loadFonts() {
  await Promise.all(["Huninn", "Andika", "'LXGW WenKai TC'"].map((f) => document.fonts.load(`64px ${f}`, "小ㄅA").catch(() => [])));
}

export interface TextOptions {
  color?: string;
  bg?: string | null;
  font?: FontName;
  /** 世界座標高度 */
  height?: number;
  border?: string;
  pad?: number;
  /** 固定寬高比（卡片用） */
  aspect?: number;
  outline?: string;
}

export function textTexture(text: string, o: TextOptions = {}) {
  const size = 150, pad = o.pad ?? 26;
  const canvas = document.createElement("canvas");
  let c = canvas.getContext("2d")!;
  const font = `${size}px ${FONT[o.font ?? "ui"]}`;
  c.font = font;
  const textW = Math.max(1, c.measureText(text).width);
  const h = size * 1.25 + pad * 2;
  const w = o.aspect ? h * o.aspect : textW + pad * 2;
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  c = canvas.getContext("2d")!;
  if (o.bg) {
    c.fillStyle = o.bg;
    c.beginPath();
    c.roundRect(5, 5, w - 10, h - 10, 46);
    c.fill();
    if (o.border) { c.strokeStyle = o.border; c.lineWidth = 10; c.stroke(); }
  }
  const scale = Math.min(1, (w - pad * 1.2) / textW);
  c.translate(w / 2, h / 2 + size * 0.04);
  c.scale(scale, scale);
  c.font = font;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  if (o.outline) { c.strokeStyle = o.outline; c.lineWidth = 24; c.strokeText(text, 0, 0); }
  c.fillStyle = o.color ?? "#3b3350";
  c.fillText(text, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, aspect: w / h };
}

/** 平面文字牌（固定面向 +z）。 */
export function textPlane(text: string, o: TextOptions = {}) {
  const { tex, aspect } = textTexture(text, o);
  const h = o.height ?? 1;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  mat.addEventListener("dispose", () => tex.dispose());
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(h * aspect, h), mat);
  mesh.userData.width = h * aspect;
  return mesh;
}

/** 永遠面向鏡頭的文字。 */
export function textSprite(text: string, o: TextOptions = {}) {
  const { tex, aspect } = textTexture(text, o);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  mat.addEventListener("dispose", () => tex.dispose());
  const s = new THREE.Sprite(mat);
  const h = o.height ?? 1;
  s.scale.set(h * aspect, h, 1);
  return s;
}
