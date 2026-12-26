import { applySafe } from "./util";
import type { App } from "../app";
import { audio } from "../core/audio";
import { currentLevel, dayKey, store, weakSkills, type Level } from "../core/store";
import { GAMES, gameOf, ZONES } from "../content/games";
import { el, icon } from "./dom";

const LEVELS = ["小芽", "小樹", "大樹"];

/** 長按 3 秒再答一題乘法，避免孩子誤入。 */
export function parentGate(app: App, ok: () => void, cancel?: () => void) {
  const a = 6 + Math.floor(Math.random() * 4), b = 3 + Math.floor(Math.random() * 6);
  const close = () => { app.closeSheet(); cancel?.(); };
  const bar = el("span", { class: "fill" });
  let timer = 0;
  const hold = el("button", { class: "btn hold", type: "button" }, bar, el("span", {}, "按住 3 秒"));
  const start = () => { window.clearTimeout(timer); hold.classList.add("on"); timer = window.setTimeout(ask, 3000); };
  const stop = () => { window.clearTimeout(timer); hold.classList.remove("on"); };
  hold.addEventListener("pointerdown", start);
  for (const t of ["pointerup", "pointerleave", "pointercancel"]) hold.addEventListener(t, stop);
  hold.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) start(); });
  hold.addEventListener("keyup", stop);
  const ask = () => {
    const input = el("input", { id: "gate", inputMode: "numeric", maxLength: 3, autocomplete: "off", aria: "答案" });
    const form = el("form", {}, el("h2", {}, `${a} × ${b} ＝ ？`), input, el("div", { class: "row" }, el("button", { class: "btn ghost", type: "button", onclick: close }, "返回"), el("button", { class: "btn go", type: "submit" }, "進入")));
    form.addEventListener("submit", (e) => { e.preventDefault(); if (Number(input.value) === a * b) ok(); else { input.value = ""; app.toast("答案不對，再試一次。"); } });
    app.sheet("gate", "家長確認", form);
    input.focus();
  };
  app.sheet("gate", "家長確認", el("h2", {}, "給家長"), el("p", {}, "請大人按住下面的按鈕。"), hold, el("button", { class: "btn ghost", type: "button", onclick: close }, "返回"));
}

export function parentPanel(app: App, selected = store.data.current ?? store.data.profiles[0]?.id) {
  const { profiles, settings } = store.data;
  const p = profiles.find((x) => x.id === selected);
  const again = (id = selected) => parentPanel(app, id);
  const inGame = !!store.data.current;
  const close = () => { store.save(); app.closeSheet(); if (inGame && profiles.some((x) => x.id === store.data.current)) app.home(undefined, true); else app.title(); };

  const parts: (HTMLElement | null)[] = [];
  if (p) {
    const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { d, v: p.days[dayKey(d)] }; });
    const max = Math.max(20 * 60, ...week.map((w) => w.v?.sec ?? 0));
    const today = week[6].v;
    const weak = weakSkills(p).slice(0, 6);
    parts.push(
      el("section", {}, el("h3", {}, `今天玩了 ${Math.round((today?.sec ?? 0) / 60)} 分鐘，完成 ${today?.plays ?? 0} 次遊戲`),
        el("div", { class: "week" }, ...week.map(({ d, v }) => el("div", {}, el("span", {}, v?.sec ? String(Math.max(1, Math.round(v.sec / 60))) : ""), el("i", { style: `height:${Math.round(((v?.sec ?? 0) / max) * 100)}%` }), el("small", {}, "日一二三四五六"[d.getDay()])))),
        el("p", { class: "hint" }, "每天的遊玩分鐘數；超過 30 秒沒有操作就不計時。")),
      el("section", {}, el("h3", {}, "可以多陪練的地方"),
        weak.length
          ? el("ul", { class: "weak" }, ...weak.map((w) => { const [g, ...rest] = w.key.split(":"); return el("li", {}, el("b", {}, rest.join(":")), ` ${GAMES.some((x) => x.id === g) ? gameOf(g).title : ""}，最近首次答對率 ${Math.round(w.rate * 100)}%`); }))
          : el("p", { class: "hint" }, "目前沒有明顯卡關的項目。同一題型練習兩次以上、首次答對率低於七成才會列在這裡，遊戲也會自動多出這些題目。")),
      el("section", {}, el("h3", {}, "各遊戲的程度"), el("p", { class: "hint" }, "連續兩次三顆星會自動升級，連續兩次一顆星會自動降一級，也可以在這裡手動調整。"),
        ...ZONES.map((z) => el("div", { class: "lvzone", style: `--c:${z.color}` }, el("h4", {}, z.title), ...GAMES.filter((g) => g.zone === z.id).map((g) => {
          const sel = el("select", { id: `lv-${g.id}`, aria: `${g.title}的程度` }, ...LEVELS.map((n, i) => el("option", { value: String(i), selected: i === currentLevel(p, g.id) }, `${n}：${g.goals[i]}`)));
          sel.addEventListener("change", () => { p.levels[g.id] = Number(sel.value) as Level; p.streak[g.id] = 0; store.save(); });
          return el("label", {}, el("span", {}, `${g.title}（玩過 ${p.plays[g.id] ?? 0} 次）`), sel);
        })))),
    );
  }
  const toggle = (id: string, label: string, get: () => boolean, set: (v: boolean) => void) => {
    const c = el("input", { type: "checkbox", id, checked: get() });
    c.addEventListener("change", () => { set(c.checked); applySafe(app); });
    return el("label", { class: "toggle" }, el("span", {}, label), c);
  };
  const select = (id: string, label: string, options: [number, string][], get: () => number, set: (v: number) => void) => {
    const s = el("select", { id }, ...options.map(([v, t]) => el("option", { value: String(v), selected: v === get() }, t)));
    s.addEventListener("change", () => { set(Number(s.value)); applySafe(app); });
    return el("label", { class: "toggle" }, el("span", {}, label), s);
  };
  parts.push(el("section", {}, el("h3", {}, "設定"),
    toggle("set-music", "背景音樂", () => settings.music, (v) => (settings.music = v)),
    toggle("set-voice", "語音說明", () => settings.voice, (v) => (settings.voice = v)),
    select("set-rate", "說話速度", [[0.75, "慢"], [0.9, "適中"], [1.05, "快"]], () => settings.rate, (v) => { settings.rate = v; audio.rate = v; void audio.say("這是現在的說話速度。"); }),
    select("set-rest", "休息提醒", [[0, "不提醒"], [10, "10 分鐘"], [15, "15 分鐘"], [20, "20 分鐘"], [30, "30 分鐘"], [45, "45 分鐘"]], () => settings.restMinutes, (v) => (settings.restMinutes = v)),
    el("p", { class: "hint" }, "學習紀錄只存在這台裝置的瀏覽器，不會上傳；清除瀏覽器資料就會消失。")));
  if (p) {
    let armed = false;
    const del = el("button", { class: "btn danger", type: "button", onclick: () => {
      if (!armed) { armed = true; del.textContent = `再按一次，刪除「${p.name}」`; window.setTimeout(() => { armed = false; del.textContent = "刪除這個孩子的紀錄"; }, 4000); return; }
      store.data.profiles = store.data.profiles.filter((x) => x.id !== p.id);
      if (store.data.current === p.id) store.data.current = null;
      store.save();
      parentPanel(app, store.data.profiles[0]?.id);
    } }, "刪除這個孩子的紀錄");
    parts.push(el("section", {}, del));
  }
  app.sheet("parents", "家長頁",
    el("div", { class: "phead" }, el("h2", {}, "家長頁"), el("button", { class: "btn go", type: "button", onclick: close }, "完成")),
    profiles.length ? el("div", { class: "who" }, ...profiles.map((x) => el("button", { type: "button", "aria-pressed": String(x.id === selected), onclick: () => again(x.id) }, icon(x.avatar), x.name))) : el("p", { class: "hint" }, "還沒有孩子的紀錄。回到首頁按「開始探險」建立第一位。"),
    ...parts);
}
