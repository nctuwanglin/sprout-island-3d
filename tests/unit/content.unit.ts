import { describe, expect, it } from "vitest";
import clips from "../../src/content/clips.json";
import { existsSync } from "node:fs";
import * as L from "../../src/content/lessons";
import { GAMES, GARDEN_ITEMS, ZONES } from "../../src/content/games";
import { HAN, LOWER, UPPER } from "../../src/content/strokes";
import { WORDS } from "../../src/content/words";
import { GAME_IDS } from "../../src/games";
import { parseMap, solveMap } from "../../src/games/logic";
import { hasModel } from "../../src/models";

const need = (keys: string[]) => expect(keys.filter((k) => !hasModel(k))).toEqual([]);
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe("題目資料", () => {
  it("用到的 3D 模型都存在", () => {
    need(WORDS.map((w) => w.key));
    need([...GAMES.map((g) => g.icon), ...ZONES.map((z) => z.guide), ...GARDEN_ITEMS.map((g) => g.key)]);
    need([...L.BLENDS.map((x) => x.key), ...L.PICTO.map((x) => x.key), ...L.LIFE.map((x) => x.key), ...L.FLOAT_ITEMS.map((x) => x.key)]);
    need([...L.CVC, ...L.LONG_WORDS, ...L.LETTER_WORDS.map((x) => x[1])]);
    need([...Object.values(L.HABITATS).flatMap((h) => [...h.animals]), ...L.EGG_LAYERS, ...L.LIVE_BIRTH, ...Object.keys(L.LEG_COUNT)]);
  });
  it("每個遊戲都有程式、每區至少兩個遊戲", () => {
    expect([...GAME_IDS].sort()).toEqual(GAMES.map((g) => g.id).sort());
    for (const z of ZONES) expect(GAMES.filter((g) => g.zone === z.id).length).toBeGreaterThanOrEqual(2);
  });
  it("列出的錄音檔都在", () => {
    const names = Array.isArray(clips) ? clips as string[] : Object.keys(clips);
    expect(names.length).toBeGreaterThan(100);
    expect(names.filter((n) => !existsSync(new URL(`../../public/audio/${n}.mp3`, import.meta.url)))).toEqual([]);
  });
});

describe("英文", () => {
  it("代表單字真的以該字母開頭", () => { for (const [a, w] of L.LETTER_WORDS) expect(w[0]).toBe(a); });
  it("單字長度符合級別", () => {
    expect(L.CVC.filter((w) => w.length !== 3)).toEqual([]);
    expect(L.LONG_WORDS.filter((w) => w.length < 4 || w.length > 5)).toEqual([]);
  });
  it("26 個大小寫字母都有筆順", () => { expect(Object.keys(UPPER)).toHaveLength(26); expect(Object.keys(LOWER)).toHaveLength(26); });
});

describe("注音與國字", () => {
  it("注音 37 個不重複", () => expect(new Set(L.SYMBOLS).size).toBe(37));
  it("拼音只用合法符號，且和字典讀音一致", () => {
    for (const b of L.BLENDS) {
      expect(b.parts.filter((p) => !L.SYMBOLS.includes(p)), b.zh).toEqual([]);
      const zy = [...L.PICTO, ...L.LIFE].find((h) => h.char === b.zh)?.zy;
      if (zy) expect(b.parts.join("") + (b.tone === 1 ? "" : L.TONE_MARK[b.tone]), b.zh).toBe(zy);
    }
    for (const lv of [0, 1, 2]) expect(L.blendsFor(lv).length).toBeGreaterThanOrEqual(5);
  });
  it("圖鑑每個字都有對應的注音", () => {
    for (const w of WORDS) expect(w.zy.trim().split(/\s+/).length, w.zh).toBe([...w.zh].length);
  });
  it("會意字的干擾選項不含答案", () => { for (const c of L.COMPOUNDS) expect(c.wrong, c.char).not.toContain(c.char); });
  it("筆畫數正確", () => {
    const n: Record<string, number> = { 一: 1, 二: 2, 三: 3, 十: 2, 人: 2, 大: 3, 口: 3, 山: 3, 土: 3, 日: 4, 月: 4, 木: 4, 中: 4, 王: 4, 工: 3 };
    for (const [c, h] of Object.entries(HAN)) expect(h.strokes.length, c).toBe(n[c]);
  });
});

describe("數學", () => {
  it("加減題都在級別範圍內", () => {
    const rnd = seeded(7);
    for (const [lv, max] of [[0, 5], [1, 10], [2, 20]]) for (let i = 0; i < 500; i++) for (const minus of [true, false]) {
      const s = L.makeSum(lv, minus, rnd);
      expect(s.answer).toBe(minus ? s.a - s.b : s.a + s.b);
      expect(s.answer).toBeGreaterThan(0);
      expect(Math.max(s.a, s.answer)).toBeLessThanOrEqual(max);
      const near = L.nearNumbers(s.answer, 4, rnd);
      expect(new Set(near).size).toBe(4);
      expect(near).toContain(s.answer);
    }
  });
  it("跳石的間隔固定", () => {
    const rnd = seeded(3);
    for (let i = 0; i < 300; i++) for (const lv of [0, 1, 2]) {
      const { seq } = L.stoneSequence(lv, rnd);
      expect(new Set(seq.slice(1).map((n, k) => n - seq[k])).size).toBe(1);
      expect(Math.min(...seq)).toBeGreaterThan(0);
    }
  });
  it("中文數字", () => expect([2, 10, 12, 20, 35, 100].map(L.zhNum)).toEqual(["二", "十", "十二", "二十", "三十五", "一百"]));
});

describe("邏輯與自然", () => {
  it("每張機器人地圖都走得到", () => {
    const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    expect(Object.keys(step)).toHaveLength(4);
    for (const maps of L.ROBOT_MAPS) for (const m of maps) {
      expect(new Set(m.map((r) => r.length)).size, m.join("/")).toBe(1);
      parseMap(m);
      expect(solveMap(m)?.length, m.join("/")).toBeGreaterThan(0);
    }
  });
  it("卵生與胎生不重疊", () => expect(L.EGG_LAYERS.filter((a) => L.LIVE_BIRTH.includes(a))).toEqual([]));
  it("浮沉兩種都有", () => { for (const v of [true, false]) expect(L.FLOAT_ITEMS.filter((x) => x.floats === v).length).toBeGreaterThanOrEqual(4); });
  it("調色的顏色都有定義", () => { for (const m of L.MIXES) for (const k of [m.a, m.b, m.out]) expect(L.COLORS[k], k).toBeTruthy(); });
});
