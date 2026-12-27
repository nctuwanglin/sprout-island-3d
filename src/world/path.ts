/** 島上的找路：先在格子上找出繞過樹和建築的路，再拉直成自然的路線。純計算，方便測試。 */
export interface Solid { x: number; z: number; r: number }
export interface Point { x: number; z: number }

const CELL = 0.5;
/** 角色身體的半徑，加上障礙物半徑就是要保持的距離。 */
const BODY = 0.6;

export class PathFinder {
  private n: number;
  /** 從島中央走得到的格子 */
  private open: Uint8Array;

  constructor(private solids: Solid[], private radius: number) {
    this.n = Math.ceil(radius / CELL) * 2 + 1;
    const free = new Uint8Array(this.n * this.n);
    for (let i = 0; i < free.length; i++) free[i] = this.isFree(this.point(i)) ? 1 : 0;
    this.open = this.largestArea(free);
  }

  private point(i: number): Point {
    const half = (this.n - 1) / 2;
    return { x: ((i % this.n) - half) * CELL, z: (Math.floor(i / this.n) - half) * CELL };
  }
  private isFree(p: Point) {
    return Math.hypot(p.x, p.z) <= this.radius && this.solids.every((s) => Math.hypot(p.x - s.x, p.z - s.z) >= s.r + BODY);
  }

  /** 相鄰的格子；斜走時兩旁也要是空的，才不會切過樹角。 */
  private neighbours(i: number, open: Uint8Array): [number, number][] {
    const { n } = this, x = i % n, z = Math.floor(i / n);
    const ok = (dx: number, dz: number) => x + dx >= 0 && x + dx < n && z + dz >= 0 && z + dz < n && open[i + dx + dz * n] === 1;
    const out: [number, number][] = [];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ok(dx, dz)) out.push([i + dx + dz * n, 1]);
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (ok(dx, dz) && ok(dx, 0) && ok(0, dz)) out.push([i + dx + dz * n, Math.SQRT2]);
    return out;
  }

  /** 只留下最大的一片相連空地，避免目標落在被樹圍住的小洞裡。 */
  private largestArea(free: Uint8Array) {
    const seen = new Uint8Array(free.length);
    let best: number[] = [];
    for (let i = 0; i < free.length; i++) {
      if (!free[i] || seen[i]) continue;
      const area = [i];
      seen[i] = 1;
      for (let k = 0; k < area.length; k++) for (const [j] of this.neighbours(area[k], free)) if (!seen[j]) { seen[j] = 1; area.push(j); }
      if (area.length > best.length) best = area;
    }
    const open = new Uint8Array(free.length);
    for (const i of best) open[i] = 1;
    return open;
  }

  private nearest(p: Point) {
    let best = -1, d = Infinity;
    for (let i = 0; i < this.open.length; i++) {
      if (!this.open[i]) continue;
      const q = this.point(i), e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (e < d) { d = e; best = i; }
    }
    return best;
  }

  /** 兩點之間能不能直直走過去。 */
  clear(a: Point, b: Point) {
    const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz || 1e-9;
    return this.solids.every((s) => {
      const t = Math.min(1, Math.max(0, ((s.x - a.x) * dx + (s.z - a.z) * dz) / len2));
      return Math.hypot(a.x + dx * t - s.x, a.z + dz * t - s.z) >= s.r + BODY - 0.02;
    });
  }

  /** 回傳接下來要依序走到的點；目標在樹或建築裡時，改走到旁邊最近的空地。 */
  find(from: Point, to: Point): Point[] {
    const exact = this.isFree(to) && this.open[this.nearest(to)] === 1;
    if (exact && this.clear(from, to)) return [{ x: to.x, z: to.z }];
    const start = this.nearest(from), goal = this.nearest(to), end = this.point(goal);
    const cost = new Float32Array(this.open.length).fill(Infinity), prev = new Int32Array(this.open.length).fill(-1);
    const guess = (i: number) => { const p = this.point(i); return Math.hypot(p.x - end.x, p.z - end.z) / CELL; };
    const heap: [number, number][] = [];
    const push = (f: number, i: number) => {
      let k = heap.push([f, i]) - 1;
      while (k > 0) { const up = (k - 1) >> 1; if (heap[up][0] <= heap[k][0]) break; [heap[up], heap[k]] = [heap[k], heap[up]]; k = up; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let k = 0; ;) {
          let m = k;
          for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return top[1];
    };
    cost[start] = 0;
    push(guess(start), start);
    while (heap.length) {
      const i = pop();
      if (i === goal) break;
      for (const [j, w] of this.neighbours(i, this.open)) if (cost[i] + w < cost[j] - 1e-4) { cost[j] = cost[i] + w; prev[j] = i; push(cost[j] + guess(j), j); }
    }
    const cells: Point[] = [];
    for (let i = goal; i !== -1; i = prev[i]) cells.unshift(this.point(i));
    if (exact && this.clear(end, to)) cells.push({ x: to.x, z: to.z });
    // 拉直：每次都走到看得到的最遠一點
    const out: Point[] = [];
    let at: Point = from;
    for (let k = 0; k < cells.length;) {
      let far = k;
      for (let m = cells.length - 1; m > k; m--) if (this.clear(at, cells[m])) { far = m; break; }
      out.push((at = cells[far]));
      k = far + 1;
    }
    return out;
  }
}
