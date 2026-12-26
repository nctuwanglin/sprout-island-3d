import { describe, expect, it } from "vitest";
import { PathFinder, type Point, type Solid } from "../../src/world/path";

/** 沿著路線走，回傳與障礙物最近的距離（扣掉障礙物半徑）。 */
function clearance(from: Point, path: Point[], solids: Solid[]) {
  let best = Infinity, at = from;
  for (const p of path) {
    for (let k = 0; k <= 40; k++) for (const s of solids) best = Math.min(best, Math.hypot(at.x + ((p.x - at.x) * k) / 40 - s.x, at.z + ((p.z - at.z) * k) / 40 - s.z) - s.r);
    at = p;
  }
  return best;
}

describe("島上找路", () => {
  it("沒有障礙就直直走", () => expect(new PathFinder([], 10).find({ x: -5, z: 0 }, { x: 5, z: 1 })).toEqual([{ x: 5, z: 1 }]));
  it("兩棵樹並排擋在正前方，也會繞過去", () => {
    const solids = [{ x: 0, z: -0.8, r: 0.7 }, { x: 0, z: 0.8, r: 0.7 }], from = { x: -5, z: 0 };
    const path = new PathFinder(solids, 10).find(from, { x: 5, z: 0 });
    expect(path.at(-1)).toEqual({ x: 5, z: 0 });
    expect(clearance(from, path, solids)).toBeGreaterThan(0.5);
  });
  it("點在樹上會走到樹旁邊", () => {
    const end = new PathFinder([{ x: 3, z: 0, r: 0.7 }], 10).find({ x: -5, z: 0 }, { x: 3, z: 0 }).at(-1)!;
    expect(Math.hypot(end.x - 3, end.z)).toBeGreaterThan(1.2);
    expect(Math.hypot(end.x - 3, end.z)).toBeLessThan(2.2);
  });
  it("目標被樹圍住時走到外面最近的地方，不會走進圍籬", () => {
    const solids = Array.from({ length: 10 }, (_, i) => ({ x: Math.cos(i * 0.628) * 2.5, z: Math.sin(i * 0.628) * 2.5, r: 0.7 }));
    const end = new PathFinder(solids, 10).find({ x: -8, z: 0 }, { x: 0, z: 0 }).at(-1)!;
    expect(Math.hypot(end.x, end.z)).toBeGreaterThan(3);
  });
});
