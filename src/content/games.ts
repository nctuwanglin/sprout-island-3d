/** 六個學習區與每個遊戲的介紹。goals 是給家長看的分級學習目標。 */
export interface GameMeta { id: string; zone: ZoneId; title: string; icon: string; goals: [string, string, string] }
export type ZoneId = "english" | "math" | "zhuyin" | "science" | "logic" | "art";
export interface ZoneMeta { id: ZoneId; title: string; guide: string; color: string; dark: string; hello: string; sky: [string, string]; ground: string }

export const ZONES: ZoneMeta[] = [
  { id: "english", title: "字母森林", guide: "parrot", color: "#ff7d6b", dark: "#b53c32", hello: "嗨，我是鸚鵡！一起玩英文字母吧。", sky: ["#8fd8f2", "#fff1cf"], ground: "#8ccf6a" },
  { id: "math", title: "數字海灣", guide: "octopus", color: "#4fb3e8", dark: "#1c6c9e", hello: "哈囉，我是章魚！我們來數一數。", sky: ["#74cdf0", "#dff7f4"], ground: "#f3dc9b" },
  { id: "zhuyin", title: "注音山丘", guide: "bear", color: "#ffb340", dark: "#9a5b00", hello: "你好，我是小熊！來認識注音和國字。", sky: ["#ffd9a0", "#fff6df"], ground: "#a8cf66" },
  { id: "science", title: "自然探索", guide: "turtle", color: "#5fc27e", dark: "#23703f", hello: "嗨，我是烏龜！猜猜看，再動手試試。", sky: ["#9be3cf", "#f2fbe0"], ground: "#79c477" },
  { id: "logic", title: "動腦遺跡", guide: "fox", color: "#a07be0", dark: "#5c3aa0", hello: "我是狐狸！想一想，你一定可以。", sky: ["#b9aaf0", "#fde6ee"], ground: "#b9b0d8" },
  { id: "art", title: "音樂畫室", guide: "cat", color: "#ff8fb8", dark: "#ab3568", hello: "我是貓咪！來玩聲音和顏色。", sky: ["#ffc2d9", "#fff4d8"], ground: "#f2b8cc" },
];

export const GAMES: GameMeta[] = [
  { id: "balloons", zone: "english", title: "字母氣球", icon: "balloon", goals: ["認識大寫字母 A–Z", "大寫配小寫", "看圖找開頭字母"] },
  { id: "train", zone: "english", title: "單字列車", icon: "bus", goals: ["聽單字找東西", "拼三個字母的單字", "拼四、五個字母的單字"] },
  { id: "letters", zone: "english", title: "字母描描樂", icon: "pen", goals: ["描直線與簡單大寫", "描全部大寫字母", "描小寫字母"] },

  { id: "feed", zone: "math", title: "餵小動物", icon: "strawberry", goals: ["數 1 到 5 個", "數 4 到 10 個", "湊成 10"] },
  { id: "stones", zone: "math", title: "數字跳石", icon: "stone", goals: ["1 到 7 的順序", "20 以內順數、倒數", "2、5、10 跳著數"] },
  { id: "bubbles", zone: "math", title: "泡泡加減", icon: "fish", goals: ["5 以內加減", "10 以內加減", "20 以內進退位"] },
  { id: "seesaw", zone: "math", title: "翹翹板比一比", icon: "elephant", goals: ["哪邊比較多", "一樣多怎麼補", "兩位數比大小"] },

  { id: "apples", zone: "zhuyin", title: "注音蘋果樹", icon: "apple", goals: ["聽音找常見注音", "全部 37 個注音", "分辨相似的注音"] },
  { id: "blend", zone: "zhuyin", title: "拼音列車", icon: "car", goals: ["兩個符號拼一聲", "兩拼加上聲調", "三拼加上聲調"] },
  { id: "hanzi", zone: "zhuyin", title: "國字變變變", icon: "mountain", goals: ["象形字", "生活常用字", "把部件合成新字"] },
  { id: "strokes", zone: "zhuyin", title: "國字描描樂", icon: "book", goals: ["一、二、三、十", "人、大、口、山、土", "日、月、木、中、王"] },

  { id: "homes", zone: "science", title: "動物分類站", icon: "whale", goals: ["動物住在哪裡", "三種環境分類", "依特徵分類"] },
  { id: "float", zone: "science", title: "浮沉實驗室", icon: "boat", goals: ["先猜再看結果", "比較不同材料", "想一想為什麼"] },
  { id: "shadow", zone: "science", title: "影子捉迷藏", icon: "sun", goals: ["移動太陽看影子", "控制影子的方向", "推理光從哪裡來"] },

  { id: "robot", zone: "logic", title: "小芽回家", icon: "house", goals: ["排出 2–4 個步驟", "繞過障礙", "先拿果子再回家"] },
  { id: "pattern", zone: "logic", title: "規律火車", icon: "gift", goals: ["AB、AAB 規律", "ABC、ABBA 規律", "找出中間缺少的"] },
  { id: "castle", zone: "logic", title: "形狀城堡", icon: "crown", goals: ["圓形、三角形、方形", "球、方塊、圓柱、圓錐", "用線索推理形狀"] },
  { id: "memory", zone: "logic", title: "翻牌找朋友", icon: "star", goals: ["3 對圖片", "圖片配國字", "圖片配英文"] },

  { id: "xylo", zone: "art", title: "彩虹木琴", icon: "bell", goals: ["記住 2–3 個音", "記住 3–5 個音", "跟著彈一首歌"] },
  { id: "mix", zone: "art", title: "調色魔法", icon: "butterfly", goals: ["認識顏色", "兩色混合", "推理要用哪兩色"] },
];
export const zoneOf = (id: ZoneId) => ZONES.find((z) => z.id === id)!;
export const gameOf = (id: string) => GAMES.find((g) => g.id === id)!;

/** 花園裝飾：累積星星解鎖，不需要「花掉」星星。 */
export const GARDEN_ITEMS: { key: string; at: number }[] = [
  { key: "flower", at: 0 }, { key: "tree", at: 0 }, { key: "mushroom", at: 3 }, { key: "rabbit", at: 6 }, { key: "house", at: 9 }, { key: "bird", at: 12 }, { key: "chair", at: 16 }, { key: "dog", at: 20 }, { key: "car", at: 24 }, { key: "pig", at: 28 },
  { key: "ball", at: 33 }, { key: "forest", at: 38 }, { key: "cat", at: 43 }, { key: "boat", at: 48 }, { key: "sheep", at: 54 }, { key: "bell", at: 60 }, { key: "penguin", at: 66 }, { key: "igloo", at: 72 }, { key: "elephant", at: 80 }, { key: "plane", at: 88 },
  { key: "lion", at: 96 }, { key: "cake", at: 105 }, { key: "panda", at: 115 }, { key: "butterfly", at: 125 }, { key: "rocket", at: 140 }, { key: "crown", at: 160 },
];
export const unlockedItems = (stars: number) => GARDEN_ITEMS.filter((g) => g.at <= stars);
