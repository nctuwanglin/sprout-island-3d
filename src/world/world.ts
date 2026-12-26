import * as THREE from "three";
import { audio } from "../core/audio";
import { disposeScene, ease, rand, Timeline, type PointerInfo, type View } from "../core/engine";
import { textSprite } from "../core/text";
import { ZONES, type ZoneId } from "../content/games";
import { avatar, model } from "../models";
import { bake, box, cached, cone, cyl, extrude, grp, instanced, sph, starPoints, tor } from "../models/kit";
import { textPlane } from "../core/text";
import { addLights, gradientTexture } from "../games/stage";

export type PlaceId = ZoneId | "garden" | "book" | "tree";
interface Place { id: PlaceId; pos: THREE.Vector3; r: number; group: THREE.Group; label: THREE.Sprite; star: THREE.Object3D }

const R = 25;
const zoneAngle: Record<ZoneId, number> = { english: 200, math: 245, zhuyin: 295, science: 340, logic: 25, art: 155 };
const polar = (deg: number, r: number) => new THREE.Vector3(Math.cos((deg * Math.PI) / 180) * r, 0, Math.sin((deg * Math.PI) / 180) * r);

const landmark: Record<ZoneId, () => THREE.Object3D> = {
  // 樹屋
  english: () => grp([
    cyl(0.75, 1.1, 3.4, "#9c6a42", { p: [0, 1.7, 0] }), ...[[0, 5.3, 0, 2], [1.6, 4.5, 0.2, 1.4], [-1.6, 4.6, 0, 1.5], [0.3, 4.6, -1.3, 1.5], [0, 6.7, 0, 1.2]].map(([x, y, z, r], i) => sph(r, ["#6cbf4f", "#7fd05f", "#5fae46"][i % 3], { p: [x, y, z] })),
    box(2.2, 1.5, 1.6, "#ffd9a0", { p: [0, 3.3, 1.1] }), cone(1.75, 1.1, "#ff7d6b", { p: [0, 4.55, 1.1], r: [0, Math.PI / 4, 0] }, 4), box(0.6, 0.95, 0.1, "#a8683d", { p: [-0.4, 3.05, 1.92] }), cyl(0.28, 0.28, 0.1, "#8fd3f5", { p: [0.55, 3.45, 1.92], r: [Math.PI / 2, 0, 0] }),
    ...[0, 1, 2, 3, 4].map((i) => box(0.8, 0.09, 0.12, "#c98d5a", { p: [-0.4, 0.35 + i * 0.5, 1.75 - i * 0.06] }, 0.03)), ...[-0.8, 0].map((x) => cyl(0.05, 0.05, 2.6, "#c98d5a", { p: [x, 1.3, 1.7] }, 8)),
  ]),
  // 燈塔
  math: () => grp([
    cyl(2.4, 2.8, 0.5, "#f3dc9b", { p: [0, 0.2, 0] }), ...[0, 1, 2, 3].map((i) => cyl(1.18 - i * 0.13, 1.3 - i * 0.13, 1.25, i % 2 ? "#ff7d6b" : "#fffaf2", { p: [0, 1.05 + i * 1.25, 0] }, 28)), cyl(1.05, 1.05, 0.2, "#4a76a8", { p: [0, 5.35, 0] }, 28), cyl(0.6, 0.6, 0.9, "#fff3a8", { p: [0, 5.9, 0] }, 20), cone(0.95, 0.9, "#4a76a8", { p: [0, 6.8, 0] }), box(0.7, 1.1, 0.2, "#8c5b3a", { p: [0, 0.95, 1.28] }, 0.15),
    grp([model("boat", 2.4)], { p: [3.2, -0.1, 1.4] }), grp([model("shell", 0.9)], { p: [-2.1, 0.35, 1.5] }),
  ]),
  // 山丘上的小屋
  zhuyin: () => grp([
    sph(3.3, "#a8cf66", { p: [0, -0.7, 0], s: [1.1, 0.95, 1] }, 28), cone(2.2, 3.6, "#93b65a", { p: [-2.2, 1.7, -1.8] }, 18), cone(0.85, 1.35, "#ffffff", { p: [-2.2, 2.95, -1.8] }, 18), grp([model("house", 2.5)], { p: [0.4, 2.2, 0.3] }), ...[0, 1, 2, 3].map((i) => cyl(0.4, 0.45, 0.14, "#f1e4c8", { p: [0.35 + Math.sin(i) * 0.3, 0.45 + i * 0.48, 3.2 - i * 0.45] })), grp([model("tree", 2.2)], { p: [2.5, 1.0, -0.5] }),
  ]),
  // 溫室
  science: () => grp([
    cyl(2.5, 2.6, 0.5, "#fffaf2", { p: [0, 0.25, 0] }, 32), sph(2.3, "#c9f1ea", { p: [0, 0.6, 0], s: [1, 1.05, 1] }, 30), ...[0, 1, 2, 3].map((i) => tor(2.32, 0.07, "#fffaf2", { p: [0, 0.6, 0], r: [0, (i * Math.PI) / 4, 0], s: [1, 1.05, 1] }, Math.PI)), tor(1.85, 0.06, "#fffaf2", { p: [0, 2.1, 0], r: [Math.PI / 2, 0, 0] }), box(1.2, 1.7, 0.5, "#5fc27e", { p: [0, 1.0, 2.2] }, 0.2), sph(0.3, "#ffcf3d", { p: [0, 3.2, 0] }),
    grp([model("flower", 1.4)], { p: [2.8, 0, 1.4] }), grp([model("flower", 1.1)], { p: [-2.7, 0, 1.6] }), grp([model("mushroom", 1.1)], { p: [3.1, 0, 0.2] }),
  ]),
  // 遺跡拱門
  logic: () => grp([
    box(6, 0.35, 4, "#cfc3ea", { p: [0, 0.17, 0] }), box(5.2, 0.35, 3.2, "#ded4f3", { p: [0, 0.5, 0] }), ...[-1.9, -0.75, 0.75, 1.9].flatMap((x) => [1.1, -1.1].map((z) => cyl(0.27, 0.32, 2.8, "#f1ebfc", { p: [x, 2.05, z] }, 16))), box(5.2, 0.42, 3.2, "#ded4f3", { p: [0, 3.65, 0] }), extrude([[-2.7, 0], [2.7, 0], [0, 1.5]], 2.9, "#b79bea", { p: [0, 3.95, 0] }), extrude(starPoints(0.42, 0.2), 0.12, "#ffcf3d", { p: [0, 4.45, 1.6] }),
    box(0.9, 0.9, 0.9, "#a07be0", { p: [0, 1.15, 0], r: [0, 0.5, 0] }),
  ]),
  // 調色盤與大鋼琴
  art: () => grp([
    cyl(2.4, 2.5, 0.4, "#fff3dc", { p: [0, 0.2, 0] }, 32), cone(2.7, 2.3, "#ff8fb8", { p: [0, 4.4, 0] }, 12), cyl(2.05, 2.05, 2.8, "#fffaf2", { p: [0, 1.8, 0] }, 12), ...Array.from({ length: 6 }, (_, i) => box(1.02, 2.82, 0.1, "#ffc2d9", { p: [Math.sin((i * Math.PI) / 3) * 1.98, 1.8, Math.cos((i * Math.PI) / 3) * 1.98], r: [0, (i * Math.PI) / 3, 0] }, 0.03)), box(1.1, 1.8, 0.25, "#7a4a8c", { p: [0, 1.2, 2.0] }, 0.3), sph(0.3, "#ffcf3d", { p: [0, 5.7, 0] }),
    ...["#ee4452", "#ffd23d", "#6ec85c", "#45b8d8", "#9257cf"].map((c, i) => box(0.42, 1.7 - i * 0.18, 0.18, c, { p: [2.7 + i * 0.05, 0.95, 1.9 - i * 0.55], r: [0, 1.3, 0] })),
  ]),
};
const blocksFor: Record<ZoneId, [string, "ui" | "latin" | "kai"]> = { english: ["ABC", "latin"], math: ["123", "ui"], zhuyin: ["ㄅㄆㄇ", "kai"], science: ["", "ui"], logic: ["", "ui"], art: ["", "ui"] };

export class World implements View {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.5, 220);
  tl = new Timeline();
  hero: THREE.Group;
  places: Place[] = [];
  /** 標題畫面時鏡頭繞著島慢慢轉 */
  title = true;
  private target: THREE.Vector3 | null = null;
  private goal: Place | null = null;
  private look = new THREE.Vector3(0, 1, 4);
  private sun: THREE.DirectionalLight;
  private water: THREE.Mesh;
  private hop = 0;
  private keys = new Set<string>();
  private marker: THREE.Mesh;
  private dragging = false;
  private solids: { x: number; z: number; r: number }[] = [];
  private clouds: THREE.Object3D[] = [];
  private critters: { o: THREE.Object3D; home: THREE.Vector3; to: THREE.Vector3; wait: number; fly: number }[] = [];
  private portrait = false;

  constructor(private o: { avatar: string; stars: number; quest: string[]; onPlace: (id: PlaceId) => void; start?: PlaceId }) {
    const evening = [18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5].includes(new Date().getHours());
    this.scene.background = evening ? gradientTexture("#8f8fe0", "#ffd0b8") : gradientTexture("#5fbdf0", "#dff5fb");
    this.scene.fog = new THREE.Fog(evening ? "#f3c4c0" : "#cdeefa", 60, 150);
    this.sun = addLights(this.scene, 20, 2048);
    if (evening) this.sun.color.set("#ffd2a0");
    this.buildLand();
    this.water = this.buildWater(evening ? "#6f94dc" : "#4fbbea");
    for (const z of ZONES) this.buildZone(z.id);
    this.buildCenter();
    this.scatter();
    this.hero = avatar(o.avatar, 2);
    const start = this.places.find((p) => p.id === o.start);
    if (start) { const d = start.pos.clone().normalize(); this.hero.position.copy(start.pos).addScaledVector(d, -(start.r + 1)); }
    else this.hero.position.set(0, 0, 6.5);
    this.look.copy(this.hero.position);
    this.scene.add(this.hero);
    this.marker = cached("marker", () => tor(0.6, 0.12, "#ffffff", { r: [Math.PI / 2, 0, 0] }));
    this.marker.castShadow = false;
    this.marker.visible = false;
    this.scene.add(this.marker);
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKey);
  }

  setAvatar(key: string) {
    const next = avatar(key, 2);
    next.position.copy(this.hero.position);
    this.hero.removeFromParent();
    this.hero = next;
    this.scene.add(next);
  }

  private buildLand() {
    const parts: THREE.Object3D[] = [
      cyl(R, R - 0.6, 1, "#93d36c", { p: [0, -0.5, 0] }, 72), cyl(R + 2.6, R + 3.4, 0.9, "#f7e3ab", { p: [0, -0.85, 0] }, 72), cyl(R + 3.4, R - 6, 5, "#c79a6c", { p: [0, -3.7, 0] }, 40),
    ];
    for (const z of ZONES) {
      const p = polar(zoneAngle[z.id], 16.5);
      parts.push(cyl(6.2, 6.2, 0.06, z.ground, { p: [p.x, 0.02, p.z] }, 44));
      for (let i = 0; i < 6; i++) { const q = polar(zoneAngle[z.id] + Math.sin(i * 1.3) * 3, 5.6 + i * 1.05); parts.push(cyl(0.62, 0.66, 0.1, "#fff0cf", { p: [q.x, 0.05, q.z] }, 14)); }
    }
    parts.push(cyl(4.6, 4.7, 0.1, "#ffeec6", { p: [0, 0.03, 0] }, 40));
    for (let i = 0; i < 5; i++) parts.push(cyl(0.62, 0.66, 0.1, "#fff0cf", { p: [Math.sin(i * 1.2) * 0.4, 0.05, 5.5 + i * 1.2] }, 14));
    this.scene.add(bake(grp(parts)));
  }

  private buildWater(color: string) {
    const g = new THREE.CircleGeometry(140, 64);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35 });
    const uTime = { value: 0 };
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = uTime;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = position.xy;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vW;\nuniform float uTime;").replace("#include <color_fragment>", `#include <color_fragment>
        float d = length(vW);
        float w = sin(vW.x*0.55+uTime*0.7+sin(vW.y*0.4+uTime*0.3)*1.6)*sin(vW.y*0.6-uTime*0.5+sin(vW.x*0.35)*1.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), smoothstep(0.82,0.9,w)*0.28);
        float shore = d - ${(R + 3.3).toFixed(1)} - sin(uTime*0.9 + atan(vW.y,vW.x)*9.0)*0.28;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75,0.96,0.96), smoothstep(5.0,0.0,shore)*0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), (1.0-smoothstep(0.12,0.3,abs(shore-0.5)))*0.75);`);
    };
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = -0.9;
    m.receiveShadow = false;
    m.userData.time = uTime;
    this.scene.add(m);
    return m;
  }

  private addPlace(id: PlaceId, pos: THREE.Vector3, r: number, group: THREE.Group, title: string, color: string, labelY: number) {
    group.position.copy(pos);
    this.scene.add(group);
    const label = textSprite(title, { bg: "#fffaf0", border: color, height: 1.75, pad: 30 });
    label.position.copy(pos).setY(labelY);
    label.renderOrder = 5;
    this.scene.add(label);
    const star = cached("quest-star", () => extrude(starPoints(0.7, 0.34), 0.22, "#ffcf3d", {}, 0.1));
    star.position.copy(pos).setY(labelY + 1.75);
    star.visible = this.o.quest.includes(id);
    star.castShadow = false;
    this.scene.add(star);
    this.places.push({ id, pos, r, group, label, star });
    this.solids.push({ x: pos.x, z: pos.z, r });
  }

  setQuest(zones: string[]) { for (const p of this.places) p.star.visible = zones.includes(p.id); }

  private buildZone(id: ZoneId) {
    const z = ZONES.find((q) => q.id === id)!;
    const pos = polar(zoneAngle[id], 16.8);
    const g = new THREE.Group();
    g.add(cached(`lm-${id}`, landmark[id]));
    const face = Math.atan2(-pos.x, -pos.z) * 0.55;
    g.rotation.y = face;
    const guide = model(z.guide, 1.9);
    guide.position.set(-2.7, id === "zhuyin" ? 0.1 : 0, 3.1);
    g.add(guide);
    const [text, font] = blocksFor[id];
    [...text].forEach((ch, i) => {
      const cols = ["#ff8a7a", "#5bb7f0", "#ffc04d"];
      const b = cached(`w-block-${cols[i]}`, () => box(0.95, 0.95, 0.95, cols[i], { p: [0, 0.48, 0] }, 0.14));
      const spot: [number, number, number] = [[1.6, 0, 3.4], [2.75, 0, 3.1], [2.15, 0.95, 3.25]][i] as [number, number, number];
      b.position.set(...spot);
      const t = textPlane(ch, { font, color: "#ffffff", outline: "#3b3350", height: 0.95 });
      t.position.set(spot[0], spot[1] + 0.5, spot[2] + 0.5);
      g.add(b, t);
    });
    this.addPlace(id, pos, 3.4, g, z.title, z.color, { english: 9.0, math: 8.6, zhuyin: 6.2, science: 5.0, logic: 7.0, art: 7.4 }[id]);
  }

  /** 中央的星星樹會隨著累積的星星長大。 */
  private buildCenter() {
    const stage = [0, 6, 20, 45, 90, 160].filter((s) => this.o.stars >= s).length - 1;
    const g = new THREE.Group();
    const h = 0.8 + stage * 1.05;
    g.add(bake(grp([
      cyl(1.9, 2.1, 0.45, "#f1e4c8", { p: [0, 0.22, 0] }, 32), cyl(1.6, 1.6, 0.1, "#a8754c", { p: [0, 0.45, 0] }, 32),
      ...(stage === 0
        ? [cyl(0.07, 0.1, 1.1, "#5fae4e", { p: [0, 1, 0] }), ...[1, -1].map((s) => sph(0.5, "#8fd65f", { p: [s * 0.42, 1.65, 0], s: [1.15, 0.35, 0.7], r: [0, 0, s * 0.45] }))]
        : [cyl(0.16 + stage * 0.08, 0.26 + stage * 0.13, h + 0.6, "#9c6a42", { p: [0, 0.45 + h / 2, 0] }), ...[[0, h + 1.1, 0, 1], [0.8, h + 0.7, 0.2, 0.72], [-0.8, h + 0.8, 0, 0.75], [0.1, h + 0.75, -0.8, 0.7], [0, h + 0.65, 0.75, 0.7], [0, h + 1.9, 0, 0.62]].map(([x, y, z, r], i) => { const k = 0.65 + stage * 0.24; return sph(r * k, ["#7fd05f", "#8fdc6a", "#6cbf4f"][i % 3], { p: [x * k, h + (y - h) * k, z * k] }, 18); })]),
    ])));
    const lights = Math.min(24, Math.floor(this.o.stars / 3));
    const k = 0.65 + stage * 0.24;
    for (let i = 0; i < lights && stage > 0; i++) {
      const a = i * 2.4, y = (i / 24) * 1.9;
      const s = cached("tree-star", () => extrude(starPoints(0.24, 0.12), 0.08, "#ffcf3d", {}, 0.04));
      s.position.set(Math.cos(a) * k * (1.5 - y * 0.42), h + (0.5 + y) * k, Math.sin(a) * k * (1.5 - y * 0.42));
      s.rotation.y = -a + Math.PI / 2;
      g.add(s);
    }
    this.addPlace("tree", new THREE.Vector3(0, 0, 0), 2.3, g, `星星樹 ★${this.o.stars}`, "#ffcf3d", Math.max(3.4, h + 3 * k + 0.6));

    const garden = new THREE.Group();
    garden.add(bake(grp([
      cyl(2.6, 2.7, 0.18, "#c7e98d", { p: [0, 0.08, 0] }, 32), ...Array.from({ length: 13 }, (_, i) => { const a = 0.5 + (i / 13) * 5.6 + Math.PI / 2; return box(0.32, 0.85, 0.12, "#fffaf2", { p: [Math.cos(a) * 2.45, 0.5, Math.sin(a) * 2.45], r: [0, -a + Math.PI / 2, 0] }, 0.06); }),
      ...[[-1.1, -0.5, "flower", 1.2], [0.2, -1.1, "house", 1.9], [1.3, -0.1, "tree", 1.7], [-0.4, 0.7, "rabbit", 1]].map(([x, z, k2, s]) => grp([model(k2 as string, s as number)], { p: [x as number, 0.15, z as number] })),
    ])));
    this.addPlace("garden", polar(118, 12.5), 2.7, garden, "我的花園", "#8fce5a", 3.6);

    const book = new THREE.Group();
    book.add(bake(grp([
      cyl(1.9, 2, 0.3, "#fff3dc", { p: [0, 0.15, 0] }, 30), ...[1, -1].map((s) => box(1.7, 0.16, 2.2, "#4f8fe0", { p: [s * 0.8, 1.0, 0], r: [0.5, 0, s * 0.18] })), ...[1, -1].map((s) => box(1.55, 0.18, 2.0, "#fffdf6", { p: [s * 0.77, 1.1, 0.03], r: [0.5, 0, s * 0.18] })), cyl(0.3, 0.5, 0.9, "#c98d5a", { p: [0, 0.55, -0.1] }),
      grp([model("whale", 1.1)], { p: [-0.8, 1.5, -0.2] }), grp([model("lion", 1.1)], { p: [0.8, 1.5, -0.2] }),
    ])));
    this.addPlace("book", polar(62, 12.5), 2.2, book, "3D 圖鑑", "#4f8fe0", 3.9);
  }

  private scatter() {
    const free = (x: number, z: number, r: number) => this.solids.every((s) => Math.hypot(s.x - x, s.z - z) > s.r + r) && !(Math.abs(x) < 2.2 && z > 3 && z < 13);
    const spots = (n: number, seed: number, lo: number, hi: number, s: number, gap: number) => {
      const out: { x: number; y: number; z: number; s: number; r: number }[] = [];
      for (let i = 0; i < n * 5 && out.length < n; i++) {
        const h = (k: number) => { const v = Math.sin(i * 127.1 + seed * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
        const a = h(1) * Math.PI * 2, r = Math.sqrt(lo * lo + h(2) * (hi * hi - lo * lo));
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        // 前方留空，避免擋住孩子看路
        if (free(x, z, gap) && !(z > 17 && Math.abs(x) < 12 && s > 1.5)) out.push({ x, y: 0, z, s: s * (0.8 + ((i * 0.37) % 0.5)), r: i });
      }
      return out;
    };
    const trees = spots(20, 0.4, 9, 23.5, 2.9, 2.3);
    for (const t of trees) this.solids.push({ x: t.x, z: t.z, r: 0.7 });
    this.scene.add(instanced("tree", () => model("tree", 1), trees));
    this.scene.add(instanced("w-pine", () => model("forest", 1), spots(9, 2.1, 20, 23.5, 2.6, 2)));
    this.scene.add(instanced("w-flower", () => model("flower", 1), spots(38, 1.1, 5.5, 23.5, 0.8, 0.6)));
    this.scene.add(instanced("w-grass", () => model("grass", 1), spots(60, 3.3, 5.5, 24, 0.6, 0.4)));
    this.scene.add(instanced("w-mush", () => model("mushroom", 1), spots(12, 5.2, 8, 23, 0.7, 0.8)));
    this.scene.add(instanced("w-stone", () => model("stone", 1), spots(12, 4.4, 24.4, 26.6, 1.0, 0)));
    for (let i = 0; i < 9; i++) {
      const c = model("cloud", rand(5, 9));
      c.castShadow = false;
      c.position.set(rand(-60, 60), rand(13, 22), rand(-65, -28));
      this.scene.add(c);
      this.clouds.push(c);
    }
    for (const [i, key] of ["bee", "butterfly", "bird", "butterfly"].entries()) this.critter(key, 0.75, 2 + i * 0.3, polar(i * 90 + 30, 9));
    for (const [i, key] of ["sheep", "rabbit", "chicken", "turtle"].entries()) this.critter(key, 1.15, 0, polar(i * 90 + 72, 10));
    const whale = model("whale", 6);
    whale.position.set(-34, -1.6, -8);
    this.scene.add(whale);
    this.critters.push({ o: whale, home: whale.position.clone(), to: whale.position.clone(), wait: 1e9, fly: -1 });
  }
  private critter(key: string, s: number, fly: number, home: THREE.Vector3) {
    const g = new THREE.Group();
    g.add(model(key, s));
    g.position.copy(home).setY(fly);
    this.scene.add(g);
    this.critters.push({ o: g, home, to: home.clone(), wait: rand(0, 3), fly });
  }

  // ---- 控制 ----
  private onKey = (e: KeyboardEvent) => {
    if (this.title) return;
    if (!e.key.startsWith("Arrow")) return;
    e.type === "keydown" ? this.keys.add(e.key) : this.keys.delete(e.key);
  };

  walkTo(id: PlaceId) {
    const p = this.places.find((q) => q.id === id);
    if (!p) return;
    this.goal = p;
    const from = this.hero.position.clone().sub(p.pos).setY(0);
    if (id !== "tree") from.lerp(p.pos.clone().negate().setLength(from.length()), 0.8);
    this.target = p.pos.clone().add(from.setLength(p.r + 1));
    this.marker.visible = false;
  }

  private ground(p: PointerInfo) {
    const v = p.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (v && Math.hypot(v.x, v.z) > R + 1.5) v.setLength(R + 1.5);
    return v;
  }
  pointerDown(p: PointerInfo) {
    if (this.title) return;
    // 招牌和建築都可以點
    for (const pl of this.places) {
      const box3 = new THREE.Box3().setFromObject(pl.group);
      const s = new THREE.Vector3();
      const hitLabel = p.ray.intersectObject(pl.label).length > 0;
      if (hitLabel || p.ray.ray.intersectBox(box3, s)) {
        audio.sfx.tap();
        this.walkTo(pl.id);
        return;
      }
    }
    this.dragging = true;
    this.goal = null;
    this.setTarget(p);
  }
  pointerMove(p: PointerInfo) { if (this.dragging) this.setTarget(p); }
  pointerUp() { this.dragging = false; }
  private setTarget(p: PointerInfo) {
    const v = this.ground(p);
    if (!v) return;
    this.target = v;
    this.marker.position.copy(v).setY(0.15);
    this.marker.visible = true;
  }

  update(dt: number, time: number) {
    this.tl.update(dt);
    (this.water.userData.time as { value: number }).value = time;
    for (const c of this.clouds) { c.position.x += dt * 0.5; if (c.position.x > 70) c.position.x = -70; }
    for (const p of this.places) {
      if (p.star.visible) p.star.rotation.y = time * 2;
      // 招牌維持差不多的螢幕大小，走近時不會擋住整個畫面
      const k = Math.min(1.5, Math.max(0.3, this.camera.position.distanceTo(p.label.position) / (this.portrait ? 40 : 34)));
      const base = (p.label.userData.base ??= p.label.scale.clone()) as THREE.Vector3;
      p.label.scale.copy(base).multiplyScalar(k);
      p.star.scale.setScalar(k);
      p.star.position.y = p.label.position.y + 1.75 * k;
    }
    this.moveCritters(dt, time);
    if (this.title) {
      const a = time * 0.06 + 1.2;
      const d = this.portrait ? 74 : 50;
      this.camera.position.set(Math.cos(a) * d, d * 0.42, Math.sin(a) * d);
      this.camera.lookAt(0, this.portrait ? 9 : 1.5, 0);
      this.lightAt(new THREE.Vector3());
      return;
    }
    this.walk(dt, time);
    const dist = this.portrait ? 21 : 15.5;
    this.look.lerp(this.hero.position, 1 - Math.exp(-dt * 3.5));
    const want = new THREE.Vector3(this.look.x * 0.94, dist * 0.62, this.look.z + dist);
    this.camera.position.lerp(want, 1 - Math.exp(-dt * 4));
    this.camera.lookAt(this.look.x * 0.97, 2.2, this.look.z - 1.5);
    this.lightAt(this.look);
  }
  private lightAt(v: THREE.Vector3) {
    this.sun.target.position.copy(v);
    this.sun.position.copy(v).add(new THREE.Vector3(-12, 24, 14));
  }

  private walk(dt: number, time: number) {
    const h = this.hero;
    if (this.keys.size) {
      const v = new THREE.Vector3((this.keys.has("ArrowRight") ? 1 : 0) - (this.keys.has("ArrowLeft") ? 1 : 0), 0, (this.keys.has("ArrowDown") ? 1 : 0) - (this.keys.has("ArrowUp") ? 1 : 0));
      if (v.lengthSq()) { this.goal = null; this.marker.visible = false; this.target = h.position.clone().setY(0).add(v.setLength(1.2)); }
    }
    if (this.target) {
      const d = this.target.clone().sub(h.position).setY(0);
      const len = d.length();
      if (len < 0.25) this.arrive();
      else {
        d.normalize();
        const stepLen = Math.min(len, dt * (len > 9 ? 11 : 7.5));
        const before = h.position.clone().setY(0);
        h.position.addScaledVector(d, stepLen);
        this.avoid(h.position, d, stepLen);
        const r = Math.hypot(h.position.x, h.position.z);
        if (r > R + 1.6) { h.position.x *= (R + 1.6) / r; h.position.z *= (R + 1.6) / r; }
        const moved = h.position.clone().setY(0).distanceTo(before);
        if (moved < stepLen * 0.15) this.arrive();
        const want = Math.atan2(d.x, d.z);
        let turn = want - h.rotation.y;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        h.rotation.y += turn * Math.min(1, dt * 10);
        const phase = Math.floor(this.hop);
        this.hop += dt * 3.4;
        if (Math.floor(this.hop) !== phase) audio.sfx.hop();
        h.position.y = Math.abs(Math.sin(this.hop * Math.PI)) * 0.5;
        h.scale.y = 1 + Math.sin(this.hop * Math.PI * 2) * 0.05;
      }
    } else {
      h.position.y *= 0.8;
      h.scale.y = 1 + Math.sin(time * 2.6) * 0.025;
    }
    if (this.marker.visible) { const s = 1 + Math.sin(time * 6) * 0.12; this.marker.scale.set(s, 1, s); if (!this.target) this.marker.visible = false; }
  }

  /** 碰到建築時沿著邊緣繞過去。 */
  private avoid(p: THREE.Vector3, dir: THREE.Vector3, stepLen: number) {
    for (const s of this.solids) {
      if (this.goal && this.goal.pos.x === s.x && this.goal.pos.z === s.z) continue;
      const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 0.001, min = s.r + 0.6;
      if (d >= min) continue;
      const side = dx * dir.z - dz * dir.x > 0 ? 1 : -1;
      const nx = dx / d, nz = dz / d;
      p.x = s.x + nx * min + nz * side * stepLen;
      p.z = s.z + nz * min - nx * side * stepLen;
    }
  }

  private arrive() {
    this.target = null;
    const goal = this.goal;
    this.goal = null;
    if (!goal) return;
    this.hero.rotation.y = Math.atan2(goal.pos.x - this.hero.position.x, goal.pos.z - this.hero.position.z);
    if (goal.id === "tree") {
      audio.sfx.star();
      void this.tl.tween(0.6, (k) => { goal.group.scale.set(1 + Math.sin(k * Math.PI * 2) * 0.05, 1 + Math.sin(k * Math.PI) * 0.08, 1); }, ease.linear);
    }
    this.o.onPlace(goal.id);
  }

  private moveCritters(dt: number, time: number) {
    for (const c of this.critters) {
      if (c.fly === -1) { c.o.position.y = -1.9 + Math.sin(time * 0.6) * 1.1; c.o.position.z = -8 + Math.sin(time * 0.12) * 14; continue; }
      c.wait -= dt;
      if (c.wait < 0) { c.to = c.home.clone().add(new THREE.Vector3(rand(-3.5, 3.5), 0, rand(-3.5, 3.5))); c.wait = rand(3, 7); }
      const d = c.to.clone().sub(c.o.position).setY(0), len = d.length();
      const moving = len > 0.2;
      if (moving) { c.o.position.addScaledVector(d.normalize(), Math.min(len, dt * (c.fly ? 1.8 : 1.1))); c.o.rotation.y = Math.atan2(d.x, d.z); }
      c.o.position.y = c.fly ? c.fly + Math.sin(time * 3 + c.home.x) * 0.35 : moving ? Math.abs(Math.sin(time * 7 + c.home.x)) * 0.25 : 0;
      if (c.fly) c.o.scale.x = 0.75 + Math.abs(Math.sin(time * 14)) * 0.3;
    }
  }

  resize(w: number, h: number) {
    this.portrait = h > w;
    this.camera.aspect = w / h;
    this.camera.fov = this.portrait ? 44 : 38;
    this.camera.updateProjectionMatrix();
  }
  /** 自動測試用。 */
  screenOf(id: PlaceId) {
    const v = this.places.find((p) => p.id === id)!.label.position.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight };
  }

  dispose() {
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKey);
    (this.scene.background as THREE.Texture).dispose();
    disposeScene(this.scene);
    this.sun.shadow.map?.dispose();
  }
}
