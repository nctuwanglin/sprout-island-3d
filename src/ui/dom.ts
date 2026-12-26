import * as THREE from "three";
import { model } from "../models";

type Child = Node | string | null | undefined | false;
interface Attrs { class?: string; id?: string; title?: string; aria?: string; style?: string; onclick?: (e: MouseEvent) => void; [k: string]: unknown }
/** 小型 DOM 建構函式；文字一律走 textContent，不會被當成 HTML。 */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false || v === null) continue;
    if (k === "class") e.className = v as string;
    else if (k === "aria") e.setAttribute("aria-label", v as string);
    else if (k === "onclick") e.addEventListener("click", v as EventListener);
    else if (k in e && k !== "style") (e as unknown as Record<string, unknown>)[k] = v;
    else e.setAttribute(k, String(v));
  }
  e.append(...children.filter((c): c is Node | string => !!c || c === ""));
  return e;
}

const thumbs = new Map<string, string>();
let kit: { r: THREE.WebGLRenderer; s: THREE.Scene; c: THREE.PerspectiveCamera } | null = null;
/** 把 3D 模型拍成小圖，按鈕圖示就和遊戲裡的東西一模一樣。 */
export function thumb(key: string): string {
  const hit = thumbs.get(key);
  if (hit) return hit;
  if (!kit) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(144, 144, false);
    const s = new THREE.Scene();
    s.add(new THREE.HemisphereLight("#ffffff", "#e0cfe8", 2.3));
    const l = new THREE.DirectionalLight("#fff1d8", 2.4);
    l.position.set(-2, 4, 5);
    s.add(l);
    const c = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    c.position.set(0, 0.95, 3.1);
    c.lookAt(0, 0.48, 0);
    kit = { r, s, c };
  }
  const m = model(key, 1);
  m.castShadow = m.receiveShadow = false;
  m.position.y = 0.5 - (m.geometry.boundingBox!.max.y) / 2;
  kit.s.add(m);
  kit.r.render(kit.s, kit.c);
  const url = kit.r.domElement.toDataURL("image/png");
  m.removeFromParent();
  thumbs.set(key, url);
  return url;
}
export const icon = (key: string, cls = "") => el("img", { src: thumb(key), alt: "", class: `thumb ${cls}`, draggable: false });
export const stars = (n: number, of = 3) => el("span", { class: "stars", role: "img", aria: `${n} 顆星` }, ...Array.from({ length: of }, (_, i) => el("i", { class: i < n ? "on" : "" })));
