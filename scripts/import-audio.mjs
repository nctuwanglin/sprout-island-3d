// 從舊站 public/audio 挑出 3D 版會用到的錄音，轉成 mp3 與 ASCII 檔名。
// 用法：node scripts/import-audio.mjs （需要 ffmpeg）
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
const src = new URL("../../public/audio/", import.meta.url).pathname;
const out = new URL("../public/audio/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const symbols = [..."ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙㄧㄨㄩㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦ"];
const words = "apple ball bed cat cup dog egg fish goat hat igloo jam kite lion map moon nest octopus pig queen rabbit sun turtle umbrella van whale x-ray yo-yo zebra".split(" ");
const pairs = [
  ...symbols.map((s, i) => [`zhuyin-symbol-${s}`, `sym-${i}`]),
  ...[..."abcdefghijklmnopqrstuvwxyz"].flatMap((l) => [[`english-letter-${l}-name`, `letter-${l}`], [`english-phoneme-${l}`, `phoneme-${l}`]]),
  ...words.map((w) => [`english-word-${w}`, `word-${w}`]),
  ...Array.from({ length: 11 }, (_, n) => [`math-number-${n}`, `num-${n}`]),
  ...[1, 2, 3, 4, 5].map((n) => [`zhuyin-tone-${n}`, `tone-${n}`]),
];
const ids = [];
for (const [from, to] of pairs) {
  if (!existsSync(`${src}${from}.m4a`)) { console.warn("缺少", from); continue; }
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${src}${from}.m4a`, "-ac", "1", "-b:a", "48k", `${out}${to}.mp3`]);
  ids.push(to);
}
writeFileSync(new URL("../src/content/clips.json", import.meta.url), JSON.stringify(ids));
console.log(ids.length, "個錄音");
