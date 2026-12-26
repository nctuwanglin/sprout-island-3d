import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * 黏土風模型工具：用基本形狀拼出模型，再用 bake() 併成單一網格
 * （顏色寫進頂點），整座島只需要很少的繪製次數。
 */
export type Part = THREE.Mesh | THREE.Group;
type V3 = [number, number, number];
export interface At { p?: V3; r?: V3; s?: V3 | number }

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function paint(color: string) {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
    m.userData.shared = true;
    matCache.set(color, m);
  }
  return m;
}

export function clayMaterial(extra: THREE.MeshStandardMaterialParameters = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, ...extra });
  // 柔和的邊緣亮光，讓圓滾滾的造型更立體
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
       outgoingLight += diffuseColor.rgb * rim * 0.35;
       #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => "clay";
  return m;
}
const CLAY = clayMaterial();
CLAY.userData.shared = true;

function place<T extends THREE.Object3D>(o: T, at: At = {}): T {
  if (at.p) o.position.set(...at.p);
  if (at.r) o.rotation.set(...at.r);
  if (at.s !== undefined) typeof at.s === "number" ? o.scale.setScalar(at.s) : o.scale.set(...at.s);
  return o;
}
const mesh = (g: THREE.BufferGeometry, color: string, at?: At) => place(new THREE.Mesh(g, paint(color)), at);

export const sph = (r: number, color: string, at?: At, seg = 20) => mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), color, at);
export const box = (w: number, h: number, d: number, color: string, at?: At, r = 0.08) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), color, at);
export const cyl = (rt: number, rb: number, h: number, color: string, at?: At, seg = 20) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color, at);
export const cone = (r: number, h: number, color: string, at?: At, seg = 20) => mesh(new THREE.ConeGeometry(r, h, seg), color, at);
export const cap = (r: number, len: number, color: string, at?: At) => mesh(new THREE.CapsuleGeometry(r, len, 6, 14), color, at);
export const tor = (r: number, tube: number, color: string, at?: At, arc = Math.PI * 2) => mesh(new THREE.TorusGeometry(r, tube, 10, 28, arc), color, at);
export const lathe = (pts: [number, number][], color: string, at?: At) =>
  mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 24), color, at);
export function extrude(pts: [number, number][], depth: number, color: string, at?: At, bevel = 0.05) {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 });
  g.translate(0, 0, -depth / 2);
  return mesh(g, color, at);
}
export const grp = (parts: THREE.Object3D[], at?: At) => {
  const g = new THREE.Group();
  g.add(...parts);
  return place(g, at);
};

export function starPoints(r = 0.6, inner = 0.3, n = 5): [number, number][] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / n, q = i % 2 ? inner : r;
    return [Math.cos(a) * q, Math.sin(a) * q];
  });
}

export function bakeGeometry(root: THREE.Object3D): THREE.BufferGeometry {
  root.updateMatrixWorld(true);
  const list: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g = g.applyMatrix4(m.matrixWorld);
    if (m.matrixWorld.determinant() < 0) {
      // 鏡射會讓面朝內，交換頂點順序修正
      for (const name of ["position", "normal", "color"]) {
        const a = g.getAttribute(name);
        if (!a) continue;
        for (let i = 0; i < a.count; i += 3) {
          const t = [a.getX(i), a.getY(i), a.getZ(i)];
          a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1));
          a.setXYZ(i + 1, t[0], t[1], t[2]);
        }
      }
    }
    const n = g.getAttribute("position").count;
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", g.getAttribute("position"));
    out.setAttribute("normal", g.getAttribute("normal"));
    if (g.getAttribute("color")) out.setAttribute("color", g.getAttribute("color"));
    else {
      const c = (m.material as THREE.MeshStandardMaterial).color;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
      out.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    }
    list.push(out);
  });
  return mergeGeometries(list)!;
}

export function bake(root: THREE.Object3D, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(bakeGeometry(root), CLAY);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
/** 同名模型共用幾何，重複使用不佔額外記憶體。 */
export function cached(key: string, build: () => THREE.Object3D): THREE.Mesh {
  let g = geoCache.get(key);
  if (!g) {
    g = bakeGeometry(build());
    g.userData.shared = true;
    g.computeBoundingBox();
    geoCache.set(key, g);
  }
  const m = new THREE.Mesh(g, CLAY);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function instanced(key: string, build: () => THREE.Object3D, places: { x: number; y: number; z: number; s: number; r: number }[]) {
  const src = cached(key, build);
  const inst = new THREE.InstancedMesh(src.geometry, CLAY, places.length);
  const o = new THREE.Object3D();
  places.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z);
    o.rotation.y = p.r;
    o.scale.setScalar(p.s);
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
  });
  inst.castShadow = inst.receiveShadow = true;
  return inst;
}
