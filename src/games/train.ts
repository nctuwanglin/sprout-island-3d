import * as THREE from "three";
import { audio, type Speech } from "../core/audio";
import { ease, pick, pickSkillsFor, sample, shuffle } from "./util";
import { BLENDS, blendsFor, CVC, LONG_WORDS, PATTERNS, patternSeq, SYMBOLS, symClip, TONE_MARK } from "../content/lessons";
import { wordOf } from "../content/words";
import { model } from "../models";
import { box, cached, cyl, grp, sph } from "../models/kit";
import { Stage, type Option } from "./stage";

const wheels = (w: number) => [-1, 1].flatMap((s) => [grp([cyl(0.2, 0.2, 0.12, "#4a4557", { r: [Math.PI / 2, 0, 0] }), cyl(0.09, 0.09, 0.14, "#ffe9b8", { r: [Math.PI / 2, 0, 0] })], { p: [s * w * 0.3, 0.2, 0.36] })]);
const engineModel = (c: string) => () => grp([
  box(1.3, 0.28, 0.8, "#5a5168", { p: [0, 0.4, 0] }), cyl(0.36, 0.36, 0.8, c, { p: [0.22, 0.85, 0], r: [0, 0, Math.PI / 2] }), box(0.55, 0.95, 0.78, c, { p: [-0.36, 0.98, 0] }), box(0.68, 0.12, 0.9, "#ffcf3d", { p: [-0.36, 1.5, 0] }),
  box(0.3, 0.32, 0.82, "#cdeefb", { p: [-0.36, 1.13, 0] }), cyl(0.15, 0.1, 0.38, "#5a5168", { p: [0.38, 1.32, 0] }), sph(0.1, "#fff3a8", { p: [0.64, 0.9, 0] }), ...wheels(1.4),
]);
const wagonModel = (c: string) => () => grp([box(1.2, 0.26, 0.85, "#5a5168", { p: [0, 0.4, 0] }), box(1.26, 0.34, 0.12, c, { p: [0, 0.62, 0.4] }), box(1.26, 0.34, 0.12, c, { p: [0, 0.62, -0.4] }), ...wheels(1.3), cyl(0.05, 0.05, 0.3, "#5a5168", { p: [0.72, 0.38, 0], r: [0, 0, Math.PI / 2] }, 8)]);

/** 有火車的舞台：車廂上有空格，選對的積木會飛進去，裝滿就開走。 */
export abstract class TrainStage extends Stage {
  train = new THREE.Group();
  slots: THREE.Vector3[] = [];

  /** 回傳選項可以放的位置。y0 為火車離地高度。 */
  makeTrain(n: number, optionCount: number, above: number) {
    const gap = 1.42;
    const cols = this.portrait ? (optionCount > 3 ? Math.ceil(optionCount / 2) : 3) : 8;
    const rows = Math.ceil(optionCount / cols);
    const width = (n + 1) * gap;
    const k = (this.optionScale = this.portrait ? Math.min(1.75, Math.max(1, width / (Math.min(cols, optionCount) * 1.75))) : 1);
    const y = rows * 1.95 * k + 0.15;
    this.fit(Math.max(width + 0.2, Math.min(cols, optionCount) * 1.75 * k, 5.4), y + 2 + above);
    this.train = new THREE.Group();
    const engine = cached(`engine-${this.ctx.zone.id}`, engineModel(this.ctx.zone.color));
    engine.position.x = (n / 2) * gap;
    this.train.add(engine);
    this.slots = [];
    for (let i = 0; i < n; i++) {
      const x = (i - n / 2) * gap;
      const car = cached(`wagon-${this.ctx.zone.id}`, wagonModel(this.ctx.zone.color));
      car.position.x = x;
      this.train.add(car);
      this.slots.push(new THREE.Vector3(x, 0.55, 0));
    }
    const rail = cached(`rail-${n}`, () => grp([box(width + 4, 0.1, 0.12, "#8d8799", { p: [0, -0.06, 0.38] }, 0.03), box(width + 4, 0.1, 0.12, "#8d8799", { p: [0, -0.06, -0.38] }, 0.03), ...Array.from({ length: Math.ceil((width + 4) / 0.7) }, (_, i) => box(0.24, 0.1, 1.2, "#b98a62", { p: [-(width + 4) / 2 + 0.35 + i * 0.7, -0.16, 0] }, 0.03))]));
    this.train.position.set(0, y, -0.4);
    rail.position.set(0, y, -0.4);
    this.root.add(rail, this.train);
    const optionSpots = Array.from({ length: optionCount }, (_, i) => {
      const r = Math.floor(i / cols), inRow = Math.min(cols, optionCount - r * cols);
      return new THREE.Vector3((i - r * cols - (inRow - 1) / 2) * 1.75 * k, ((rows - 1 - r) * 1.95 + 0.25) * k, 0.4);
    });
    const x = this.train.position.x;
    void this.tl.tween(0.8, (k) => { this.train.position.x = x - (1 - k) * 14; }, ease.out);
    return { optionSpots, top: y + 2 };
  }

  /** 依序把 answer 填進車廂。 */
  async fill(answer: string[], blocks: { text: string; obj: THREE.Object3D }[], hintFor: (i: number) => string | Speech, sayFor: (i: number) => Speech | null, skill: string) {
    let first = true;
    const pool = [...blocks];
    for (let i = 0; i < answer.length; i++) {
      const glow = this.glow(i);
      const options: Option[] = pool.map((b) => ({ obj: b.obj, ok: b.text === answer[i], cy: 0.55, r: 0.85 }));
      this.quiet = true;
      const ok = await this.choose(options, { hint: hintFor(i) });
      this.quiet = false;
      first = first && ok;
      glow.removeFromParent();
      // 同一個字母可能有兩塊，用孩子真正點的那一塊
      const block = pool.find((b) => b.obj === this.lastPressed)!;
      pool.splice(pool.indexOf(block), 1);
      audio.sfx.slot();
      const say = sayFor(i);
      if (say) void audio.say(say);
      const to = this.slots[i].clone().add(this.train.position);
      await this.move(block.obj, to, 0.5, 0.8, 1);
      this.train.attach(block.obj);
    }
    this.record(first, skill);
  }

  /** 拼字過程中每一格不分開計分，整個字算一題。 */
  private quiet = false;
  private lastPressed: THREE.Object3D | null = null;
  addTap(obj: THREE.Object3D, fn: () => void, o: { cy?: number; r?: number; ok?: boolean } = {}) {
    return super.addTap(obj, () => { this.lastPressed = obj; fn(); }, o);
  }
  record(first: boolean, skill?: string) {
    if (!this.quiet) super.record(first, skill);
  }

  private glow(i: number) {
    const g = cached("slot-glow", () => box(1.05, 1.05, 0.2, "#fff6c9", {}, 0.15));
    g.castShadow = false;
    g.position.copy(this.slots[i]);
    g.position.y += 0.55;
    g.position.z = -0.15;
    this.train.add(g);
    void this.pulse(g);
    return g;
  }
  private async pulse(g: THREE.Object3D) {
    while (g.parent) await this.tl.tween(0.9, (k) => g.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12), ease.linear);
  }

  async depart() {
    const x = this.train.position.x;
    audio.note(620, 0.35, "triangle", 0.25);
    audio.note(780, 0.5, "triangle", 0.25, 0.15);
    await this.tl.tween(1.1, (k) => { this.train.position.x = x + k * k * 16; }, ease.linear);
  }
}

export class WordTrain extends TrainStage {
  private words = pickSkillsFor(this.ctx, this.ctx.level === 2 ? LONG_WORDS : CVC, (w) => w, 5);
  async round(i: number) {
    const word = this.words[i], w = wordOf(word);
    const say: Speech = { text: word, lang: "en", clip: `word-${word}` };
    if (this.ctx.level === 0) {
      const keys = shuffle([word, ...sample(CVC.filter((x) => x !== word && x[0] !== word[0]), 2)]);
      const { optionSpots } = this.makeTrain(1, 3, 0.4);
      const opts = keys.map((key, k) => {
        const obj = this.modelOption(key, optionSpots[k], 1.3, k);
        return { obj, ok: key === word, key };
      });
      void this.ask("聽一聽，是哪一個？", say, "請它上車吧。", say);
      await this.choose(opts, { skill: word, hint: say });
      const right = opts.find((o) => o.ok)!;
      void this.move(right.obj, this.slots[0].clone().add(this.train.position), 0.6, 1, 1).then(() => this.train.attach(right.obj));
      await this.cheer(right.obj, 0.8, say, w.zh, say);
      await this.depart();
      return;
    }
    const letters = [...word];
    const extra = sample([..."abcdefghiklmnoprstuw"].filter((l) => !letters.includes(l)), this.ctx.level === 1 ? 1 : 2);
    const all = shuffle([...letters, ...extra]);
    const { optionSpots, top } = this.makeTrain(letters.length, all.length, 2);
    const pic = model(word, 1.7);
    pic.position.set(0, top + 0.35, -0.4);
    this.root.add(pic);
    this.perch(pic, 2.1);
    this.popIn(pic, 0.2);
    const blocks = all.map((text, k) => ({ text, obj: this.blockOption(text, optionSpots[k], k, { font: "latin", size: 1.15 }) }));
    void this.ask(`拼出 ${w.zh} 的英文`, say, "把字母依序放上車。", say);
    await this.fill(letters, blocks, (n) => ({ text: `第${"一二三四五六"[n]}個字母是 ${letters[n]}`, clip: `phoneme-${letters[n]}` }), (n) => ({ text: letters[n].toUpperCase(), lang: "en", clip: `phoneme-${letters[n]}` }), word);
    await this.cheer(pic, 0.8, say, { text: `${letters.join(", ")}. ${word}`, lang: "en" });
    await this.depart();
  }
}

export class ZhuyinTrain extends TrainStage {
  private items = pickSkillsFor(this.ctx, blendsFor(this.ctx.level), (b) => b.zh, 5);
  async round(i: number) {
    const b = this.items[i];
    const withTone = this.ctx.level > 0;
    const answer = [...b.parts, ...(withTone ? [TONE_MARK[b.tone]] : [])];
    const extra = sample(SYMBOLS.filter((s) => !b.parts.includes(s) && !BLENDS.some((x) => x.key === b.key && x.parts.includes(s))), this.ctx.level === 0 ? 1 : 2);
    const all = shuffle([...b.parts, ...extra]);
    const { optionSpots, top } = this.makeTrain(answer.length, withTone ? Math.max(all.length, 4) : all.length, 2);
    const pic = model(b.key, 1.7);
    pic.position.set(0, top + 0.35, -0.4);
    this.root.add(pic);
    this.perch(pic, 2.1);
    this.popIn(pic, 0.2);
    const blocks = all.map((text, k) => ({ text, obj: this.blockOption(text, optionSpots[k], k, { font: "kai", size: 1.15 }) }));
    void this.ask(`拼出「${b.zh}」的注音`, `${b.zh}。`, `把${b.zh}的注音拼出來。`);
    const clip = (n: number): Speech => ({ text: b.parts[n], clip: symClip(b.parts[n]) });
    await this.fill(b.parts, blocks, clip, clip, b.zh);
    if (withTone) {
      for (const x of blocks) if (x.obj.parent === this.root) x.obj.removeFromParent();
      const tones = ([1, 2, 3, 4] as const).map((t, k) => ({ t, obj: this.blockOption(TONE_MARK[t], optionSpots[k], k, { font: "kai", size: 1.15 }) }));
      void this.ask(`「${b.zh}」是第幾聲？`, `${b.zh}，`, "是第幾聲呢？", `${b.zh}。`);
      const right = tones.find((x) => x.t === b.tone)!;
      await this.choose(tones.map((x) => ({ obj: x.obj, ok: x.t === b.tone, cy: 0.55, r: 0.85 })), { skill: `第${b.tone}聲`, hint: { text: `再聽一次，${b.zh}。` } });
      audio.sfx.slot();
      await this.move(right.obj, this.slots[b.parts.length].clone().add(this.train.position), 0.5, 0.8, 1);
      this.train.attach(right.obj);
    }
    await this.cheer(pic, 0.8, `${b.zh}，拼對了。`);
    await this.depart();
  }
}

export class PatternTrain extends TrainStage {
  async round(i: number) {
    const lv = this.ctx.level;
    const unit = pick(PATTERNS[lv]);
    const kinds = sample(["apple", "banana", "grapes", "star", "flower", "ball", "fish", "gift", "carrot", "leaf"], 4);
    const n = lv === 0 ? 6 : this.portrait ? 7 : 8;
    const seq = patternSeq(unit, kinds, n);
    const missing = lv === 2 ? 2 + Math.floor(Math.random() * (n - 3)) : n - 1;
    const answer = seq[missing];
    const options = shuffle([...new Set([answer, ...shuffle(kinds)])].slice(0, 3));
    const { optionSpots } = this.makeTrain(n, 3, 0.2);
    seq.forEach((key, k) => {
      if (k === missing) return;
      const m = model(key, 1.05);
      m.position.copy(this.slots[k]);
      this.train.add(m);
    });
    const q = this.sign("？", this.slots[missing].clone(), { height: 1.1, pad: 20 });
    q.position.y += 0.6;
    this.train.add(q);
    const names = seq.map((k) => wordOf(k).zh);
    void this.ask(lv === 2 ? "中間少了什麼？" : "接下來是什麼？", names.map((x, k) => (k === missing ? "什麼呢" : x)).join("，"), lv === 2 ? "中間少了哪一個？" : "接下來是哪一個？");
    const opts = options.map((key, k) => ({ obj: this.modelOption(key, optionSpots[k], 1.25, k), ok: key === answer, key }));
    await this.choose(opts, { skill: `規律 ${unit}`, hint: `從頭念念看：${names.slice(0, unit.length * 2).join("，")}。` });
    const right = opts.find((o) => o.ok)!;
    q.removeFromParent();
    await this.move(right.obj, this.slots[missing].clone().add(this.train.position), 0.6, 1, 0.85);
    this.train.attach(right.obj);
    await this.cheer(right.obj, 0.5, `${names.slice(0, unit.length).join("，")}，一直重複。`);
    if (i < this.rounds) await this.depart();
  }
}
