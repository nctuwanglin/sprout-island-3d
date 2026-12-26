/** 學習紀錄：全部存在這台裝置的瀏覽器，不上傳。 */
export type Level = 0 | 1 | 2;
export interface SkillStat { n: number; ok: number; recent: number[] }
export interface Day { sec: number; plays: number; done: string[]; bonus: boolean }
export interface GardenItem { cell: number; item: string; rot: number }
export interface Profile {
  id: string;
  name: string;
  avatar: string;
  band: Level;
  stars: number;
  levels: Record<string, Level>;
  best: Record<string, number>;
  streak: Record<string, number>;
  plays: Record<string, number>;
  skills: Record<string, SkillStat>;
  days: Record<string, Day>;
  garden: GardenItem[];
}
export interface Settings { music: boolean; voice: boolean; rate: number; restMinutes: number }
export interface SaveData { version: 1; profiles: Profile[]; current: string | null; settings: Settings }

const KEY = "sprout-island-3d:v1";
export const AVATARS = ["koala", "rabbit", "cat", "bear", "fox", "penguin"];
export const MAX_PROFILES = 6;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number, min = 0, max = 1e9) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const level = (v: unknown): Level => (v === 1 || v === 2 ? v : 0);

function mapObj<T>(v: unknown, fn: (x: unknown) => T): Record<string, T> {
  return isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fn(x)])) : {};
}

export function newProfile(name: string, avatar: string, band: Level): Profile {
  return {
    id: `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, name: name.trim().slice(0, 8) || "小芽", avatar, band,
    stars: 0, levels: {}, best: {}, streak: {}, plays: {}, skills: {}, days: {}, garden: [],
  };
}

function cleanProfile(v: unknown): Profile | null {
  if (!isObj(v) || typeof v.id !== "string") return null;
  const base = newProfile(typeof v.name === "string" ? v.name : "", AVATARS.includes(v.avatar as string) ? (v.avatar as string) : "koala", level(v.band));
  return {
    ...base,
    id: v.id,
    stars: num(v.stars, 0),
    levels: mapObj(v.levels, level),
    best: mapObj(v.best, (x) => num(x, 0, 0, 3)),
    streak: mapObj(v.streak, (x) => num(x, 0, -9, 99)),
    plays: mapObj(v.plays, (x) => num(x, 0)),
    skills: mapObj(v.skills, (x) => {
      const s = isObj(x) ? x : {};
      return { n: num(s.n, 0), ok: num(s.ok, 0), recent: Array.isArray(s.recent) ? s.recent.map((r) => (r ? 1 : 0)).slice(-10) : [] };
    }),
    days: mapObj(v.days, (x) => {
      const d = isObj(x) ? x : {};
      return { sec: num(d.sec, 0), plays: num(d.plays, 0), done: Array.isArray(d.done) ? d.done.filter((g): g is string => typeof g === "string") : [], bonus: d.bonus === true };
    }),
    garden: Array.isArray(v.garden)
      ? v.garden.filter((g): g is GardenItem => isObj(g) && Number.isInteger(g.cell) && typeof g.item === "string").map((g) => ({ cell: g.cell, item: g.item, rot: num(g.rot, 0, 0, 3) }))
      : [],
  };
}

export function parseSave(raw: string | null): SaveData {
  let v: unknown = null;
  try { v = raw ? JSON.parse(raw) : null; } catch { /* 壞掉的紀錄當作沒有 */ }
  const o = isObj(v) ? v : {};
  const s = isObj(o.settings) ? o.settings : {};
  const profiles = (Array.isArray(o.profiles) ? o.profiles : []).map(cleanProfile).filter((p): p is Profile => !!p).slice(0, MAX_PROFILES);
  return {
    version: 1,
    profiles,
    current: profiles.some((p) => p.id === o.current) ? (o.current as string) : null,
    settings: { music: s.music !== false, voice: s.voice !== false, rate: num(s.rate, 0.9, 0.6, 1.2), restMinutes: num(s.restMinutes, 20, 0, 60) },
  };
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const dayOf = (p: Profile, key = dayKey()): Day => (p.days[key] ??= { sec: 0, plays: 0, done: [], bonus: false });

/** 首次答對率換成星星；完成就至少一顆，不會空手而回。 */
export const starsFor = (firstTry: number, total: number) => (firstTry / total >= 0.8 ? 3 : firstTry / total >= 0.5 ? 2 : 1);

export function currentLevel(p: Profile, game: string): Level {
  return p.levels[game] ?? p.band;
}

/** 連續兩次三顆星就升級；連續兩次只有一顆星就悄悄退一級。 */
export function applyResult(p: Profile, game: string, lv: Level, firstTry: number, total: number, today = dayKey()) {
  const stars = starsFor(firstTry, total);
  const before = p.stars;
  p.stars += stars;
  const key = `${game}:${lv}`;
  p.best[key] = Math.max(p.best[key] ?? 0, stars);
  p.plays[game] = (p.plays[game] ?? 0) + 1;
  const day = dayOf(p, today);
  day.plays++;
  if (!day.done.includes(game)) day.done.push(game);
  let levelChange: "up" | "down" | null = null;
  if (lv === currentLevel(p, game)) {
    const s = p.streak[game] ?? 0;
    const next = stars === 3 ? Math.max(0, s) + 1 : stars === 1 ? Math.min(0, s) - 1 : 0;
    p.streak[game] = next;
    if (next >= 2 && lv < 2) { p.levels[game] = (lv + 1) as Level; p.streak[game] = 0; levelChange = "up"; }
    else if (next <= -2 && lv > 0) { p.levels[game] = (lv - 1) as Level; p.streak[game] = 0; levelChange = "down"; }
  }
  return { stars, before, after: p.stars, levelChange };
}

export function recordSkill(p: Profile, key: string, ok: boolean) {
  const s = (p.skills[key] ??= { n: 0, ok: 0, recent: [] });
  s.n++;
  if (ok) s.ok++;
  s.recent = [...s.recent, ok ? 1 : 0].slice(-10);
}

export function weakSkills(p: Profile): { key: string; rate: number; n: number }[] {
  return Object.entries(p.skills)
    .map(([key, s]) => ({ key, n: s.n, rate: s.recent.reduce((a, b) => a + b, 0) / Math.max(1, s.recent.length) }))
    .filter((s) => s.n >= 2 && s.rate < 0.7)
    .sort((a, b) => a.rate - b.rate);
}

/** 抽題：常錯的、還沒遇過的優先，其餘隨機。 */
export function pickSkills<T>(p: Profile, items: readonly T[], keyOf: (t: T) => string, n: number): T[] {
  const scored = items.map((item) => {
    const s = p.skills[keyOf(item)];
    const need = !s ? 0.5 : 1 - s.recent.reduce((a, b) => a + b, 0) / Math.max(1, s.recent.length);
    return { item, score: need * 0.8 + Math.random() };
  });
  const out = scored.sort((a, b) => b.score - a.score).map((s) => s.item);
  while (out.length && out.length < n) out.push(...out.slice(0, n - out.length));
  return out.slice(0, n);
}

/** 今天的一小步：同一天固定三個遊戲、來自不同學習區，少玩的和常錯的優先。 */
export function dailyQuest(p: Profile, games: readonly { id: string; zone: string }[], today = dayKey()): string[] {
  const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
  const day = p.days[today];
  // 用「今天以前」的次數計算，玩過之後清單不會跳動
  const score = (id: string) => ((p.plays[id] ?? 0) - (day?.done.includes(id) ? 1 : 0)) * 0.15 + hash(today + p.id + id);
  const out: { id: string; zone: string }[] = [];
  for (const g of [...games].sort((a, b) => score(a.id) - score(b.id))) if (out.length < 3 && !out.some((o) => o.zone === g.zone)) out.push(g);
  return out.map((g) => g.id);
}

class Store {
  data: SaveData;
  constructor() {
    let raw: string | null = null;
    try { raw = localStorage.getItem(KEY); } catch { /* 私密瀏覽可能不允許 */ }
    this.data = parseSave(raw);
  }
  get profile(): Profile {
    return this.data.profiles.find((p) => p.id === this.data.current) ?? this.data.profiles[0];
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 存不了仍可繼續玩 */ }
  }
}
export const store = new Store();
