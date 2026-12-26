import * as THREE from "three";
import { ANIMALS, sproutTop } from "./animals";
import { cached, grp } from "./kit";
import { THINGS } from "./things";

export const MODEL_KEYS = [...Object.keys(ANIMALS), ...Object.keys(THINGS)];
export const hasModel = (key: string) => key in ANIMALS || key in THINGS;

/** 置中、站在 y=0、最長邊正規化為 1 的模型。 */
export function model(key: string, size = 1.5): THREE.Mesh {
  const m = cached(key, () => {
    const build = ANIMALS[key] ?? THINGS[key];
    if (!build) throw new Error(`沒有這個模型：${key}`);
    const g = grp([build()]);
    const b = new THREE.Box3().setFromObject(g);
    const d = b.getSize(new THREE.Vector3());
    const k = 1 / Math.max(d.x, d.y, d.z);
    g.scale.setScalar(k);
    g.position.set(-((b.min.x + b.max.x) / 2) * k, -b.min.y * k, -((b.min.z + b.max.z) / 2) * k);
    return grp([g]);
  });
  m.scale.setScalar(size);
  return m;
}

/** 孩子的角色：頭上有小芽，外層 Group 方便做跳躍動畫。 */
export function avatar(key: string, height = 1.8): THREE.Group {
  const body = cached(`avatar-${key}`, () => {
    const g = ANIMALS[key]();
    const top = new THREE.Box3().setFromObject(g).max.y;
    const y = key === "rabbit" ? 1.86 : Math.min(top, 1.9);
    return grp([g, sproutTop({ p: [0, y - 0.03, 0], s: 1.15 })]);
  });
  body.scale.setScalar(height / 2.25);
  const outer = new THREE.Group();
  outer.add(body);
  return outer;
}
