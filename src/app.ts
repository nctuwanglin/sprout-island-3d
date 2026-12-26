import { audio } from "./core/audio";
import { Engine } from "./core/engine";
import { applyResult, AVATARS, currentLevel, dailyQuest, dayOf, MAX_PROFILES, newProfile, store, type Level, type Profile } from "./core/store";
import { GAMES, gameOf, GARDEN_ITEMS, unlockedItems, ZONES, zoneOf, type GameMeta, type ZoneId } from "./content/games";
import { WORDS, wordOf, type Word } from "./content/words";
import { createGame } from "./games";
import type { Stage } from "./games/stage";
import { el, icon, stars, thumb } from "./ui/dom";
import type { Hud } from "./ui/hud";
import { parentGate, parentPanel } from "./ui/parent";
import { Garden, Showcase } from "./world/rooms";
import { World, type PlaceId } from "./world/world";

export const LEVEL_NAMES = ["小芽", "小樹", "大樹"];
export const BANDS = ["3–4 歲", "5–6 歲", "7–8 歲"];

export class App {
  engine: Engine;
  world: World | null = null;
  game: Stage | null = null;
  garden: Garden | null = null;
  private screen = el("div", { class: "screen" });
  private overlay = el("div", { class: "overlay" });
  private toastEl = el("div", { class: "toast", role: "status" });
  private toastTimer = 0;
  private lastInput = performance.now();
  private session = 0;
  private tickCount = 0;

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.engine = new Engine(canvas);
    root.append(this.screen, this.overlay, this.toastEl);
    this.applySettings();
    for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, () => { this.lastInput = performance.now(); audio.unlock(); }, { capture: true });
    document.addEventListener("visibilitychange", () => { audio.suspend(document.hidden); store.save(); });
    document.addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("gesturestart", (e) => e.preventDefault());
    window.setInterval(() => this.clock(), 1000);
  }

  applySettings() {
    const s = store.data.settings;
    audio.voice = s.voice;
    audio.rate = s.rate;
    audio.setMusic(s.music);
  }

  private clock() {
    if (document.hidden || !store.data.current || performance.now() - this.lastInput > 30000) return;
    dayOf(store.profile).sec++;
    this.session++;
    if (++this.tickCount % 10 === 0) store.save();
  }

  private setScreen(cls: string, ...children: Parameters<typeof el>[2][]) {
    const next = el("div", { class: `screen ${cls}` }, ...children);
    this.screen.replaceWith(next);
    this.screen = next;
    this.toastEl.classList.remove("show");
  }
  sheet(cls: string, label: string, ...children: Parameters<typeof el>[2][]) {
    const box = el("div", { class: `sheet ${cls}`, role: "dialog", "aria-modal": "true", aria: label }, ...children);
    this.overlay.replaceChildren(box);
    this.overlay.classList.add("open");
    this.overlay.scrollTop = 0;
    this.toastEl.classList.remove("show");
    (box.querySelector("button") as HTMLButtonElement | null)?.focus({ preventScroll: true });
    return box;
  }
  closeSheet = () => { this.overlay.classList.remove("open"); this.overlay.replaceChildren(); };
  toast(text: string, good = false) {
    this.toastEl.textContent = text;
    this.toastEl.className = `toast show ${good ? "good" : ""}`;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove("show"), good ? 1300 : 2600);
  }
  private button(label: string, cls: string, fn: () => void, aria = label) {
    return el("button", { class: `btn ${cls}`, type: "button", aria, onclick: () => { audio.sfx.tap(); fn(); } }, label);
  }

  // ---- 標題與角色 ----
  private openWorld(start?: PlaceId) {
    const p = store.data.profiles.length ? store.profile : null;
    const quest = p ? this.questZones(p) : [];
    this.world = new World({ avatar: p?.avatar ?? "koala", stars: p?.stars ?? 0, quest, start, onPlace: (id) => this.arrive(id) });
    this.game = null;
    this.garden = null;
    this.engine.setView(this.world);
  }

  title() {
    store.data.current = null;
    this.openWorld();
    this.closeSheet();
    const { profiles } = store.data;
    const cards = profiles.map((p) => el("button", { class: "kid", type: "button", aria: `${p.name}，開始玩`, onclick: () => this.enter(p) }, icon(p.avatar), el("b", {}, p.name), el("small", {}, `★ ${p.stars}`)));
    this.setScreen("title",
      el("h1", {}, el("span", {}, "小芽探險島"), el("em", {}, "3D")),
      el("div", { class: "kids" },
        ...cards,
        profiles.length < MAX_PROFILES && el("button", { class: "kid add", type: "button", onclick: () => this.createProfile() }, el("span", { class: "plus", "aria-hidden": "true" }, "＋"), el("b", {}, profiles.length ? "新朋友" : "開始探險"))),
      this.button("給家長", "ghost parent", () => this.parents()),
    );
  }

  private createProfile() {
    let avatarKey = AVATARS[store.data.profiles.length % AVATARS.length], band: Level = 0;
    const name = el("input", { id: "kid-name", maxLength: 8, placeholder: "小芽", autocomplete: "off", aria: "暱稱" });
    const pick = <T,>(items: T[], current: () => T, set: (t: T) => void, render: (t: T) => HTMLElement, cls: string) => {
      const row = el("div", { class: `choices ${cls}` });
      const draw = () => row.replaceChildren(...items.map((t) => { const b = render(t); b.setAttribute("aria-pressed", String(t === current())); b.addEventListener("click", () => { audio.sfx.tap(); set(t); draw(); }); return b; }));
      draw();
      return row;
    };
    const animals = pick(AVATARS, () => avatarKey, (a) => { avatarKey = a; this.world?.setAvatar(a); }, (a) => el("button", { type: "button", aria: wordOf(a).zh }, icon(a)), "animals");
    const ages = pick<Level>([0, 1, 2], () => band, (b) => (band = b), (b) => el("button", { type: "button" }, BANDS[b]), "ages");
    this.sheet("create", "建立角色",
      el("h2", {}, "選一個夥伴"), animals,
      el("label", { for: "kid-name" }, "暱稱"), name,
      el("p", { class: "label" }, "年齡（只用來決定起點，之後會自動調整）"), ages,
      el("div", { class: "row" }, this.button("返回", "ghost", this.closeSheet), this.button("出發！", "go", () => {
        const p = newProfile(name.value, avatarKey, band);
        store.data.profiles.push(p);
        this.enter(p, true);
      })),
    );
  }

  private enter(p: Profile, fresh = false) {
    audio.unlock();
    store.data.current = p.id;
    store.save();
    this.closeSheet();
    this.openWorld();
    this.home(undefined, true);
    void audio.say(fresh ? `${p.name}，歡迎來到小芽探險島！點一點地上，就可以走路。看到星星的地方，有今天的任務喔。` : `${p.name}，歡迎回來！`);
    if (fresh) this.toast("點地上走路，點建築就能進去玩！");
  }

  // ---- 島上 ----
  private questZones(p: Profile) {
    const { done } = dayOf(p);
    return dailyQuest(p, GAMES).filter((g) => !done.includes(g)).map((g) => gameOf(g).zone as string);
  }

  /** 回到島上的介面。 */
  home(start?: PlaceId, keepWorld = false) {
    if (!keepWorld || !this.world) this.openWorld(start);
    this.world!.title = false;
    const p = store.profile;
    const quest = dailyQuest(p, GAMES);
    const day = dayOf(p);
    const doneN = quest.filter((g) => day.done.includes(g)).length;
    const dock: { id: PlaceId; label: string; key: string; color: string }[] = [
      ...ZONES.map((z) => ({ id: z.id as PlaceId, label: z.title, key: z.guide, color: z.color })),
      { id: "garden", label: "花園", key: "flower", color: "#8fce5a" }, { id: "book", label: "圖鑑", key: "book", color: "#4f8fe0" },
    ];
    this.setScreen("home",
      el("header", {},
        el("button", { class: "me", type: "button", aria: "換人玩", onclick: () => this.title() }, icon(p.avatar), el("span", {}, el("b", {}, p.name), el("small", {}, `★ ${p.stars}`))),
        el("button", { class: "quest", type: "button", id: "quest", onclick: () => this.questSheet() },
          el("b", {}, doneN >= 3 ? "今天的任務完成了！" : "今天的一小步"), el("span", { class: "pips" }, ...quest.map((g) => el("i", { class: day.done.includes(g) ? "on" : "" }, icon(gameOf(g).icon))))),
        el("button", { class: "btn ghost gear", type: "button", aria: "給家長", onclick: () => this.parents() }, "家長"),
      ),
      el("nav", { class: "dock", aria: "學習區" }, ...dock.map((d) => el("button", { type: "button", style: `--c:${d.color}`, "data-place": d.id, onclick: () => { audio.sfx.tap(); this.world?.walkTo(d.id); } }, icon(d.key), el("span", {}, d.label)))),
    );
    this.restCheck();
  }

  private questSheet() {
    audio.sfx.tap();
    const p = store.profile, day = dayOf(p);
    this.sheet("zone", "今天的一小步",
      el("h2", {}, "今天的一小步"),
      el("p", {}, "玩完這三個遊戲，就會多得到 3 顆星星。"),
      el("div", { class: "games" }, ...dailyQuest(p, GAMES).map((g) => this.gameCard(gameOf(g), day.done.includes(g)))),
      this.button("回到島上", "ghost", this.closeSheet));
    void audio.say("這是今天的三個任務，選一個開始吧。");
  }

  private arrive(id: PlaceId) {
    if (id === "garden") return this.openGarden();
    if (id === "book") return this.openBook();
    if (id === "tree") {
      const next = GARDEN_ITEMS.find((g) => g.at > store.profile.stars);
      const text = next ? `星星樹有${store.profile.stars}顆星，再${next.at - store.profile.stars}顆，就能得到${wordOf2(next.key)}。` : "星星樹掛滿星星，所有禮物都得到了！";
      this.toast(text.replace("星星樹有", "★ "));
      void audio.say(text);
      return;
    }
    this.openZone(id);
  }

  openZone(id: ZoneId) {
    const z = zoneOf(id);
    this.sheet("zone", z.title,
      el("div", { class: "zhead", style: `--c:${z.color}` }, icon(z.guide), el("div", {}, el("h2", {}, z.title), el("p", {}, z.hello))),
      el("div", { class: "games" }, ...GAMES.filter((g) => g.zone === id).map((g) => this.gameCard(g))),
      this.button("回到島上", "ghost", this.closeSheet));
    void audio.say(z.hello);
  }

  private gameCard(g: GameMeta, done = false) {
    const p = store.profile;
    const now = currentLevel(p, g.id);
    const z = zoneOf(g.zone);
    return el("article", { class: `card ${done ? "done" : ""}`, style: `--c:${z.color};--d:${z.dark}` },
      el("button", { class: "play", type: "button", "data-game": g.id, aria: `玩${g.title}`, onclick: () => { audio.sfx.tap(); this.play(g.id, now); } }, icon(g.icon), el("b", {}, g.title), el("small", {}, g.goals[now])),
      el("div", { class: "levels" }, ...([0, 1, 2] as Level[]).map((lv) => el("button", { type: "button", class: lv === now ? "now" : "", "data-level": lv, aria: `${g.title} ${LEVEL_NAMES[lv]}：${g.goals[lv]}`, onclick: () => { audio.sfx.tap(); this.play(g.id, lv); } }, LEVEL_NAMES[lv], stars(p.best[`${g.id}:${lv}`] ?? 0)))));
  }

  // ---- 遊戲 ----
  play(id: string, level: Level) {
    const meta = gameOf(id), zone = zoneOf(meta.zone);
    this.closeSheet();
    const prompt = el("p", { class: "prompt", role: "status" });
    const pips = el("div", { class: "progress", aria: "進度" });
    const strip = el("div", { class: "strip" });
    const pad = el("div", { class: "pad" });
    let lastPad = 0;
    const hud: Hud = {
      onRepeat: null,
      prompt: (t) => { prompt.textContent = t; prompt.classList.toggle("long", t.length > 16); },
      toast: (t, good) => this.toast(t, good),
      progress: (d, n) => pips.replaceChildren(...Array.from({ length: n }, (_, i) => el("i", { class: i < d ? "on" : i === d ? "now" : "" }))),
      reserveTop: () => (window.innerHeight > window.innerWidth ? 176 : Math.min(118, window.innerHeight * 0.27)),
      reserveBottom: () => (pad.childElementCount ? pad.offsetHeight + strip.offsetHeight + 26 : 14),
      strip: (t) => { strip.textContent = t; },
      controls: (list) => {
        pad.replaceChildren(...(list ?? []).map((b) => el("button", { class: `btn ${b.cls ?? ""}`, type: "button", aria: b.aria, "data-id": b.id, onclick: b.onClick }, b.label)));
        if (!list) strip.textContent = "";
        const size = list?.length ?? 0;
        // 按鈕列出現或消失時才重算鏡頭，避免畫面跳動
        if (!!size !== !!lastPad) this.game?.resize(window.innerWidth, window.innerHeight);
        lastPad = size;
      },
    };
    this.setScreen("play",
      el("div", { class: "bar" },
        this.button("←", "round", () => this.home(meta.zone), "離開遊戲"),
        el("div", { class: "ask" }, prompt, pips),
        el("button", { class: "btn round say", type: "button", aria: "再聽一次", onclick: () => hud.onRepeat?.() }, speakerIcon())),
      el("div", { class: "bottom" }, strip, pad));
    this.world = null;
    const game = createGame({ meta, zone, level, profile: store.profile, hud, onDone: (r) => this.finish(meta, level, r) });
    this.game = game;
    this.engine.setView(game);
    void game.start();
  }

  private finish(meta: GameMeta, level: Level, r: { firstTry: number; total: number }) {
    const p = store.profile, day = dayOf(p);
    const had = unlockedItems(p.stars).length;
    const res = applyResult(p, meta.id, level, r.firstTry, r.total);
    const quest = dailyQuest(p, GAMES);
    let bonus = false;
    if (!day.bonus && quest.every((g) => day.done.includes(g))) { day.bonus = true; bonus = true; p.stars += 3; }
    store.save();
    const gifts = unlockedItems(p.stars).slice(had);
    audio.sfx.win();
    const next = quest.find((g) => !day.done.includes(g));
    const msg = res.stars === 3 ? "太棒了！三顆星！" : res.stars === 2 ? "做得很好！" : "完成了，你很努力！";
    this.sheet("reward", "完成",
      el("div", { class: "big-stars" }, ...[0, 1, 2].map((i) => el("i", { class: i < res.stars ? "on" : "", style: `animation-delay:${0.15 + i * 0.22}s` }))),
      el("h2", {}, msg),
      bonus && el("p", { class: "note" }, "今天的任務全部完成，多得 3 顆星！"),
      res.levelChange === "up" && el("p", { class: "note" }, `升級了！下次玩「${LEVEL_NAMES[currentLevel(p, meta.id)]}」。`),
      gifts.length > 0 && el("div", { class: "gifts" }, ...gifts.map((g) => icon(g.key)), el("p", {}, `花園多了${gifts.map((g) => wordOf2(g.key)).join("、")}！`)),
      el("div", { class: "row" }, this.button("再玩一次", "ghost", () => this.play(meta.id, currentLevel(p, meta.id))), next && next !== meta.id ? this.button("下一個任務", "", () => { this.closeSheet(); this.play(next, currentLevel(p, next)); }) : null, this.button("回到島上", "go", () => { this.closeSheet(); this.home(meta.zone); })));
    void audio.say(msg, gifts.length ? `你得到新禮物，${gifts.map((g) => wordOf2(g.key)).join("、")}，可以放進花園喔。` : "", bonus ? "今天的任務也完成了！" : "");
  }

  // ---- 花園 ----
  openGarden() {
    const p = store.profile;
    this.world = null;
    const garden = new Garden(p, (item) => { store.save(); if (item) { const w = WORDS.find((x) => x.key === item); if (w) void audio.say(w.zh, { text: w.en, lang: "en" }); } });
    this.garden = garden;
    const open = unlockedItems(p.stars);
    garden.selected = open[0].key;
    const tray = el("div", { class: "tray" });
    const draw = () => tray.replaceChildren(
      el("button", { type: "button", class: "erase", "aria-pressed": String(garden.erasing), onclick: () => { audio.sfx.tap(); garden.erasing = !garden.erasing; draw(); } }, "收回"),
      ...GARDEN_ITEMS.map((g) => {
        const ok = g.at <= p.stars;
        return el("button", { type: "button", "data-item": g.key, class: ok ? "" : "locked", disabled: !ok, aria: ok ? wordOf2(g.key) : `${g.at} 顆星解鎖`, "aria-pressed": String(ok && !garden.erasing && garden.selected === g.key), onclick: () => { audio.sfx.tap(); garden.erasing = false; garden.selected = g.key; draw(); void audio.say(wordOf2(g.key)); } }, icon(g.key), el("small", {}, ok ? wordOf2(g.key) : `★ ${g.at}`));
      }));
    draw();
    this.setScreen("room", el("div", { class: "bar" }, this.button("←", "round", () => this.home("garden"), "回到島上"), el("div", { class: "ask" }, el("p", { class: "prompt" }, "點草地放東西，再點一下會轉身"))), tray);
    this.engine.setView(garden);
    void audio.say("這是你的花園，選一個東西，再點草地放上去。");
  }

  // ---- 圖鑑 ----
  openBook() {
    this.world = null;
    const view = new Showcase();
    const groups: Word["group"][] = ["動物", "食物", "東西", "自然"];
    let group = groups[0], i = 0;
    const list = () => WORDS.filter((w) => w.group === group);
    const card = el("section", { class: "wordcard" });
    const tabs = el("div", { class: "tabs" });
    const show = (speak = true) => {
      const w = list()[i];
      view.show(w);
      tabs.replaceChildren(...groups.map((g) => el("button", { type: "button", "aria-pressed": String(g === group), onclick: () => { audio.sfx.tap(); group = g; i = 0; show(); } }, g)));
      card.replaceChildren(
        el("button", { type: "button", class: "zh", aria: `聽${w.zh}`, onclick: () => { view.bounce(); void audio.say(w.zh); } }, el("span", { class: "han" }, w.zh), el("span", { class: "zy" }, w.zy)),
        el("button", { type: "button", class: "en", lang: "en", aria: `Listen: ${w.en}`, onclick: () => { view.bounce(); void audio.say({ text: w.en, lang: "en", clip: `word-${w.en}` }); } }, w.en),
        el("p", {}, w.fact),
        el("div", { class: "row" }, this.button("←", "round", () => step(-1), "上一個"), this.button("聽故事", "", () => { view.bounce(); void audio.say(w.fact); }), this.button("→", "round go", () => step(1), "下一個")));
      if (speak) void audio.say(w.zh, { text: w.en, lang: "en", clip: `word-${w.en}` });
    };
    const step = (d: number) => { i = (i + d + list().length) % list().length; show(); };
    this.setScreen("room book", el("div", { class: "bar" }, this.button("←", "round", () => this.home("book"), "回到島上"), tabs), card);
    this.engine.setView(view);
    show();
  }

  // ---- 家長與休息 ----
  parents() {
    audio.sfx.tap();
    parentGate(this, () => parentPanel(this));
  }

  private restCheck() {
    const limit = store.data.settings.restMinutes * 60;
    if (!limit || this.session < limit) return;
    this.sheet("rest", "休息時間", icon("koala", "sleep"), el("h2", {}, "眼睛休息一下"), el("p", {}, `已經玩了 ${Math.round(this.session / 60)} 分鐘。看看窗外遠遠的地方，喝口水、動一動吧！`),
      el("div", { class: "row" }, this.button("家長：再玩一次", "ghost", () => parentGate(this, () => { this.session = 0; this.closeSheet(); }, () => this.restCheck()))));
    void audio.say("玩好久了，眼睛休息一下。看看遠遠的地方，喝口水，動一動吧！");
  }
}

const wordOf2 = (key: string) => WORDS.find((w) => w.key === key)?.zh ?? (key === "forest" ? "小樹林" : key === "igloo" ? "冰屋" : key);
const speakerIcon = () => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", "M4 9v6h4l5 4V5L8 9H4zm12-1.5c1.3 1 2 2.6 2 4.5s-.7 3.5-2 4.5M18.5 5c2 1.7 3 4.1 3 7s-1 5.3-3 7");
  p.setAttribute("fill", "currentColor");
  p.setAttribute("stroke", "currentColor");
  p.setAttribute("stroke-width", "1.6");
  p.setAttribute("stroke-linecap", "round");
  p.setAttribute("fill-rule", "evenodd");
  s.append(p);
  return s;
};
export { thumb };
