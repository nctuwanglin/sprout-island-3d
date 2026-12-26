import { describe, expect, it } from "vitest";
import { GAMES } from "../../src/content/games";
import { applyResult, currentLevel, dailyQuest, newProfile, parseSave, pickSkills, recordSkill, starsFor, weakSkills } from "../../src/core/store";

const kid = () => ({ ...newProfile("測試", "koala", 1), id: "fixed" });

describe("學習紀錄", () => {
  it("壞掉或空白的紀錄不會讓網站打不開", () => {
    for (const raw of [null, "", "{", "[]", "3", '{"profiles":[1,null,{"id":5}]}']) expect(parseSave(raw).profiles).toEqual([]);
    const p = parseSave('{"profiles":[{"id":"a","stars":"x","garden":[{"cell":"0"}],"levels":{"feed":9}}],"current":"b"}');
    expect(p.profiles[0]).toMatchObject({ id: "a", name: "小芽", stars: 0, garden: [], levels: { feed: 0 } });
    expect(p.current).toBeNull();
  });
  it("存檔再讀回來完全相同", () => {
    const p = kid();
    applyResult(p, "feed", 1, 5, 5);
    recordSkill(p, "feed:5", true);
    const save = { version: 1 as const, profiles: [p], current: p.id, settings: { music: false, voice: true, rate: 0.9, restMinutes: 20 } };
    expect(parseSave(JSON.stringify(save))).toEqual(save);
  });
  it("星星至少一顆", () => expect([starsFor(0, 5), starsFor(3, 5), starsFor(4, 5)]).toEqual([1, 2, 3]));
  it("連續兩次三星升級，連續兩次一星退級", () => {
    const p = kid();
    applyResult(p, "feed", 1, 5, 5);
    expect(currentLevel(p, "feed")).toBe(1);
    expect(applyResult(p, "feed", 1, 5, 5).levelChange).toBe("up");
    expect(currentLevel(p, "feed")).toBe(2);
    applyResult(p, "feed", 2, 0, 5);
    expect(applyResult(p, "feed", 2, 0, 5).levelChange).toBe("down");
    expect(currentLevel(p, "feed")).toBe(1);
  });
  it("每日任務是三個不同區的遊戲，同一天固定", () => {
    const p = kid();
    for (let d = 1; d <= 28; d++) {
      const day = `2026-02-${String(d).padStart(2, "0")}`, q = dailyQuest(p, GAMES, day);
      expect(new Set(q.map((id) => GAMES.find((g) => g.id === id)!.zone)).size).toBe(3);
      expect(dailyQuest(p, GAMES, day)).toEqual(q);
    }
  });
  it("常錯的內容會列出來，也比較常出現", () => {
    const p = kid();
    for (let i = 0; i < 5; i++) { recordSkill(p, "apples:ㄅ", false); recordSkill(p, "apples:ㄆ", true); }
    expect(weakSkills(p)[0].key).toBe("apples:ㄅ");
    let hit = 0;
    for (let i = 0; i < 300; i++) if (pickSkills(p, [..."ㄅㄆㄇㄈㄉㄊ"], (s) => `apples:${s}`, 2).includes("ㄅ")) hit++;
    expect(hit).toBeGreaterThan(120);
  });
});
