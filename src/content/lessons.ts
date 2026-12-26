/** 各遊戲的題目資料。純資料，不碰畫面，方便測試與擴充。 */

export const SYMBOLS = [..."ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙㄧㄨㄩㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦ"];
export const symClip = (s: string) => `sym-${SYMBOLS.indexOf(s)}`;
/** 形狀或聲音容易搞混的注音，第三級用來當選項。 */
export const LOOKALIKE = ["ㄅㄆㄉ", "ㄋㄌㄖ", "ㄓㄗㄐ", "ㄔㄘㄑ", "ㄕㄙㄒ", "ㄈㄏㄨ", "ㄢㄤㄞ", "ㄣㄥㄦ", "ㄛㄜㄡ", "ㄝㄟㄞ", "ㄇㄈㄩ", "ㄚㄠㄧ", "ㄍㄎㄏ", "ㄉㄊㄌ"].map((s) => [...s]);
export const EASY_SYMBOLS = [..."ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄏㄚㄧㄨ"];

/** 拼音列車：parts 依序拼，tone 1–4。 */
export interface Blend { key: string; zh: string; parts: string[]; tone: 1 | 2 | 3 | 4 }
const b = (key: string, zh: string, parts: string, tone: Blend["tone"]): Blend => ({ key, zh, parts: [...parts], tone });
export const BLENDS: Blend[] = [
  b("cat", "貓", "ㄇㄠ", 1), b("pig", "豬", "ㄓㄨ", 1), b("car", "車", "ㄔㄜ", 1), b("book", "書", "ㄕㄨ", 1), b("cup", "杯", "ㄅㄟ", 1), b("mountain", "山", "ㄕㄢ", 1), b("chicken", "雞", "ㄐㄧ", 1),
  b("dog", "狗", "ㄍㄡ", 3), b("egg", "蛋", "ㄉㄢ", 4), b("tree", "樹", "ㄕㄨ", 4), b("door", "門", "ㄇㄣ", 2), b("umbrella", "傘", "ㄙㄢ", 3), b("horse", "馬", "ㄇㄚ", 3), b("drum", "鼓", "ㄍㄨ", 3), b("hand", "手", "ㄕㄡ", 3), b("moon", "月", "ㄩㄝ", 4),
  b("flower", "花", "ㄏㄨㄚ", 1), b("bird", "鳥", "ㄋㄧㄠ", 3), b("bear", "熊", "ㄒㄩㄥ", 2), b("ball", "球", "ㄑㄧㄡ", 2), b("star", "星", "ㄒㄧㄥ", 1), b("boat", "船", "ㄔㄨㄢ", 2), b("fire", "火", "ㄏㄨㄛ", 3), b("water", "水", "ㄕㄨㄟ", 3), b("bed", "床", "ㄔㄨㄤ", 2), b("elephant", "象", "ㄒㄧㄤ", 4), b("cow", "牛", "ㄋㄧㄡ", 2), b("turtle", "龜", "ㄍㄨㄟ", 1), b("ice", "冰", "ㄅㄧㄥ", 1),
];
export const TONE_MARK = { 1: "ˉ", 2: "ˊ", 3: "ˇ", 4: "ˋ" } as const;
export const blendsFor = (level: number) =>
  level === 0 ? BLENDS.filter((x) => x.parts.length === 2 && x.tone === 1) : level === 1 ? BLENDS.filter((x) => x.parts.length === 2) : BLENDS.filter((x) => x.parts.length === 3);

/** 國字：第一級象形字、第二級生活字、第三級把部件合成新字。 */
export interface Hanzi { char: string; key: string; word: string; zy: string }
const h = (char: string, key: string, word: string, zy: string): Hanzi => ({ char, key, word, zy });
export const PICTO: Hanzi[] = [
  h("山", "mountain", "高山", "ㄕㄢ"), h("水", "water", "喝水", "ㄕㄨㄟˇ"), h("日", "sun", "日光", "ㄖˋ"), h("月", "moon", "月亮", "ㄩㄝˋ"), h("木", "tree", "樹木", "ㄇㄨˋ"),
  h("火", "fire", "火苗", "ㄏㄨㄛˇ"), h("人", "person", "大人", "ㄖㄣˊ"), h("口", "mouth", "嘴巴的口", "ㄎㄡˇ"), h("手", "hand", "小手", "ㄕㄡˇ"), h("目", "eye", "眼睛的目", "ㄇㄨˋ"), h("雨", "rain", "下雨", "ㄩˇ"), h("石", "stone", "石頭", "ㄕˊ"),
];
export const LIFE: Hanzi[] = [
  h("魚", "fish", "小魚", "ㄩˊ"), h("鳥", "bird", "小鳥", "ㄋㄧㄠˇ"), h("馬", "horse", "小馬", "ㄇㄚˇ"), h("羊", "sheep", "綿羊", "ㄧㄤˊ"), h("牛", "cow", "乳牛", "ㄋㄧㄡˊ"), h("貓", "cat", "小貓", "ㄇㄠ"), h("狗", "dog", "小狗", "ㄍㄡˇ"), h("花", "flower", "花朵", "ㄏㄨㄚ"), h("車", "car", "車子", "ㄔㄜ"),
  h("書", "book", "看書", "ㄕㄨ"), h("門", "door", "開門", "ㄇㄣˊ"), h("傘", "umbrella", "雨傘", "ㄙㄢˇ"), h("船", "boat", "坐船", "ㄔㄨㄢˊ"), h("球", "ball", "皮球", "ㄑㄧㄡˊ"), h("星", "star", "星星", "ㄒㄧㄥ"), h("雲", "cloud", "白雲", "ㄩㄣˊ"), h("床", "bed", "睡床", "ㄔㄨㄤˊ"), h("家", "house", "回家", "ㄐㄧㄚ"),
];
export interface Compound { parts: string[]; char: string; word: string; story: string; wrong: string[] }
const c = (parts: string, char: string, word: string, story: string, wrong: string): Compound => ({ parts: [...parts], char, word, story, wrong: [...wrong] });
export const COMPOUNDS: Compound[] = [
  c("日月", "明", "明亮", "太陽和月亮在一起，好明亮。", "朋晴"), c("木木", "林", "樹林", "兩棵樹站一起，就是樹林。", "休相"), c("木木木", "森", "森林", "好多好多樹，就是森林。", "林品"),
  c("人木", "休", "休息", "人靠著樹，坐下來休息。", "林體"), c("女子", "好", "很好", "女和子在一起，就是好。", "妹奶"), c("小大", "尖", "尖尖的", "上面小，下面大，就是尖。", "少太"),
  c("田力", "男", "男生", "在田裡出力氣，就是男。", "里加"), c("口鳥", "鳴", "鳥鳴", "小鳥張開口，唱歌叫做鳴。", "唱島"), c("火火", "炎", "炎熱", "兩個火疊起來，好炎熱。", "秋談"),
  c("山石", "岩", "岩石", "山上的大石頭，就是岩石。", "仙右"), c("日生", "星", "星星", "日和生放在一起，就是星。", "早明"), c("口口口", "品", "品嘗", "三個口在一起，就是品。", "回森"),
  c("手目", "看", "看見", "把手放在眼睛上，看遠遠的地方。", "睡拿"), c("車車車", "轟", "轟隆隆", "三輛車一起開，轟隆隆好大聲。", "輪連"), c("不正", "歪", "歪歪的", "不正，就是歪。", "杯止"),
];

/** 英文單字，鍵值就是模型名稱。 */
export const CVC = ["cat", "dog", "pig", "sun", "hat", "cup", "bed", "bus", "bag", "fox", "egg", "bee", "key", "car", "cow", "owl"];
export const LONG_WORDS = ["fish", "frog", "star", "moon", "tree", "book", "ball", "cake", "milk", "drum", "lion", "bird", "bear", "crab", "boat", "apple", "house", "horse", "plane", "whale", "sheep", "chair"];
/** 字母與代表單字（開頭音明確、不易混淆）。 */
export const LETTER_WORDS: [string, string][] = [
  ["a", "apple"], ["b", "ball"], ["c", "cat"], ["d", "dog"], ["e", "egg"], ["f", "fish"], ["g", "goat"], ["h", "hat"], ["i", "igloo"], ["j", "jam"], ["k", "kite"], ["l", "lion"], ["m", "moon"], ["n", "nest"],
  ["o", "octopus"], ["p", "pig"], ["r", "rabbit"], ["s", "sun"], ["t", "turtle"], ["u", "umbrella"], ["w", "whale"],
];
export const LETTER_CONFUSE: Record<string, string> = { a: "oeu", b: "dpq", c: "oeg", d: "bpq", e: "aco", f: "tlj", g: "qpy", h: "nmk", i: "ljt", j: "igy", k: "hxt", l: "itj", m: "nwu", n: "mhu", o: "ace", p: "qbd", q: "pgd", r: "nvs", s: "zcx", t: "fli", u: "nvw", v: "wuy", w: "vmu", x: "kzy", y: "vgj", z: "sxn" };
/** 開頭音相同或很像，不可同時當選項。 */
export const SAME_SOUND = ["ckq", "gj", "cs", "ie", "ao", "sz", "vf", "ea", "uao"];
export const soundsAlike = (a: string, z: string) => a === z || SAME_SOUND.some((s) => s.includes(a) && s.includes(z));

/** 動物住哪裡（每種動物主要的生活環境）。 */
export const HABITATS = {
  sea: { zh: "海裡", animals: ["fish", "whale", "octopus", "crab"] },
  forest: { zh: "森林", animals: ["bear", "fox", "owl", "monkey"] },
  farm: { zh: "農場", animals: ["cow", "pig", "chicken", "sheep", "horse"] },
} as const;
export type Habitat = keyof typeof HABITATS;
export const EGG_LAYERS = ["chicken", "turtle", "fish", "penguin", "bird", "frog", "butterfly", "owl", "bee"];
export const LIVE_BIRTH = ["cat", "dog", "pig", "rabbit", "lion", "elephant", "whale", "cow", "monkey", "bear"];
export const LEG_COUNT: Record<string, number> = { bird: 2, chicken: 2, penguin: 2, cat: 4, dog: 4, horse: 4, elephant: 4, turtle: 4, cow: 4, bee: 6, butterfly: 6, fish: 0, whale: 0 };

export interface FloatItem { key: string; zh: string; floats: boolean; why: string }
const f = (key: string, zh: string, floats: boolean, why: string): FloatItem => ({ key, zh, floats, why });
export const FLOAT_ITEMS: FloatItem[] = [
  f("apple", "蘋果", true, "蘋果裡面藏著很多空氣，所以會浮。"), f("stone", "石頭", false, "石頭很密實，所以沉下去了。"), f("leaf", "葉子", true, "葉子又薄又輕，浮在水面上。"), f("key", "鐵鑰匙", false, "實心的金屬很密實，所以沉下去了。"),
  f("log", "木頭", true, "木頭雖然重，可是比同樣大小的水輕，所以會浮。"), f("coin", "錢幣", false, "錢幣小小的，可是金屬很密實，還是會沉。"), f("ball", "皮球", true, "皮球裡面裝滿空氣，所以會浮。"), f("spoon", "鐵湯匙", false, "鐵湯匙是實心的金屬，所以沉下去了。"),
  f("ice", "冰塊", true, "水變成冰以後會變得比較輕，所以冰塊會浮。"), f("grapes", "葡萄", false, "葡萄小小的，可是比同樣大小的水重，所以會沉。"), f("watermelon", "西瓜", true, "西瓜很重，可是比同樣大小的水輕，所以會浮。"), f("boat", "小船", true, "船裡面空空的裝著空氣，所以會浮。"), f("carrot", "紅蘿蔔", false, "紅蘿蔔很密實，所以沉下去了。"), f("orange", "橘子", true, "橘子皮裡有好多小氣泡，像穿了救生衣。"),
];

/** 規律：回傳完整序列，最後一個是答案。 */
export const PATTERNS: string[][] = [["AB", "AAB", "ABB"], ["AAB", "ABB", "ABC", "ABBA"], ["ABC", "AABB", "ABAC", "ABCB"]];
export function patternSeq(unit: string, items: string[], length: number) {
  return Array.from({ length }, (_, i) => items[unit.charCodeAt(i % unit.length) - 65]);
}

/** 調色：兩色混合（顏料）。 */
export const MIXES = [
  { a: "red", b: "yellow", out: "orange" }, { a: "yellow", b: "blue", out: "green" }, { a: "red", b: "blue", out: "purple" },
  { a: "red", b: "white", out: "pink" }, { a: "blue", b: "white", out: "sky" }, { a: "black", b: "white", out: "gray" },
] as const;
export const COLORS: Record<string, { zh: string; en: string; hex: string }> = {
  red: { zh: "紅色", en: "red", hex: "#ee4452" }, yellow: { zh: "黃色", en: "yellow", hex: "#ffd23d" }, blue: { zh: "藍色", en: "blue", hex: "#3d7fe8" }, white: { zh: "白色", en: "white", hex: "#fffdf8" }, black: { zh: "黑色", en: "black", hex: "#35313f" },
  orange: { zh: "橘色", en: "orange", hex: "#ff9330" }, green: { zh: "綠色", en: "green", hex: "#52b858" }, purple: { zh: "紫色", en: "purple", hex: "#9257cf" }, pink: { zh: "粉紅色", en: "pink", hex: "#ff9fbe" }, sky: { zh: "淺藍色", en: "light blue", hex: "#8cc7f7" }, gray: { zh: "灰色", en: "gray", hex: "#9c99a6" },
};

export interface Sum { a: number; b: number; minus: boolean; answer: number }
/** 產生加減題；答案一定落在該級範圍內。 */
export function makeSum(level: number, minus: boolean, rnd = Math.random): Sum {
  const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
  if (level === 0) {
    if (minus) { const a = int(2, 5), b = int(1, a - 1); return { a, b, minus, answer: a - b }; }
    const a = int(1, 4), b = int(1, 5 - a); return { a, b, minus, answer: a + b };
  }
  if (level === 1) {
    if (minus) { const a = int(5, 10), b = int(1, a - 1); return { a, b, minus, answer: a - b }; }
    const a = int(2, 8), b = int(1, 10 - a); return { a, b, minus, answer: a + b };
  }
  if (minus) { const a = int(11, 18), b = int(2, 9); return { a, b, minus, answer: a - b }; }
  const a = int(5, 9), b = int(11 - a, 9); return { a, b, minus, answer: a + b };
}
export function nearNumbers(answer: number, n: number, rnd = Math.random): number[] {
  const pool = [answer - 2, answer - 1, answer + 1, answer + 2, answer + 3].filter((x) => x >= 0);
  const out = [answer];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out.sort((x, y) => x - y);
}
const DIGITS = "零一二三四五六七八九";
export const zhNum = (n: number): string => (n < 10 ? DIGITS[n] : n < 20 ? `十${n % 10 ? DIGITS[n % 10] : ""}` : n < 100 ? `${DIGITS[Math.floor(n / 10)]}十${n % 10 ? DIGITS[n % 10] : ""}` : n === 100 ? "一百" : String(n));
/** 數東西時「二」要說「兩」。 */
export const zhCount = (n: number) => (n === 2 ? "兩" : zhNum(n));

/** 數字跳石。 */
export function stoneSequence(level: number, rnd = Math.random): { seq: number[]; rule: string } {
  const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
  if (level === 0) { const s = int(1, 3); return { seq: Array.from({ length: 5 }, (_, i) => s + i), rule: "從小到大" }; }
  if (level === 1) {
    if (rnd() < 0.35) { const s = int(6, 10); return { seq: Array.from({ length: 6 }, (_, i) => s - i), rule: "倒著數" }; }
    const s = int(4, 14); return { seq: Array.from({ length: 6 }, (_, i) => s + i), rule: "從小到大" };
  }
  const step = [2, 5, 10][int(0, 2)];
  return { seq: Array.from({ length: 6 }, (_, i) => step * (i + 1)), rule: `每次加${zhNum(step)}` };
}

/** 機器人地圖：S 起點、G 終點、# 障礙、* 果子。每關都經過測試確認走得到。 */
export const ROBOT_MAPS: string[][][] = [
  [["S.G"], ["S..G"], ["S..", "..G"], ["S.", "..", ".G"], ["..G", "S.."], ["S...", "...G"]],
  [["S#G", "...", "..."], ["S..", "##.", "G.."], ["..G", ".#.", "S.."], ["S.#G", "..#.", "...."], ["G#..", "...S", ".#.."], ["S#..", "..#G", "...."]],
  [["S.*", "#..", "G.."], ["*..S", ".##.", "...G"], ["S#G", ".#.", "*.."], ["S..#", ".#*.", "...G"], ["*#..S", "...#.", "G...."], ["S.#..", "..#*.", "....G"]],
];

/** 音樂：C 大調八音。 */
export const SCALE = [262, 294, 330, 349, 392, 440, 494, 523];
export const SOLFEGE = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si", "Do"];
export const SONGS = [
  { name: "小星星", notes: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0] },
  { name: "瑪莉有隻小綿羊", notes: [2, 1, 0, 1, 2, 2, 2, 1, 1, 1, 2, 4, 4] },
  { name: "兩隻老虎", notes: [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, 4, 2, 3, 4] },
];
