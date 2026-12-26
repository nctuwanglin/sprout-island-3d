import clipList from "../content/clips.json";

/**
 * 聲音：優先播放舊站的錄音，沒有錄音的句子用裝置內建語音。
 * 兩者都不可用時安靜結束，畫面上仍有文字與示範。
 */
const clips = new Set<string>(clipList);
export type Speech = { text: string; lang?: "zh" | "en"; clip?: string };

export class AudioKit {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer = 0;
  private element: HTMLAudioElement | null = null;
  private token = 0;
  private finish: (() => void) | null = null;
  music = true;
  voice = true;
  rate = 0.9;
  muted = false;

  /** 必須由使用者點擊觸發，否則 iPad 不會出聲。 */
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.1;
        this.musicGain.connect(this.master);
      } catch { return; }
      this.element = new Audio();
      speechSynthesis?.getVoices();
    }
    void this.ctx.resume().catch(() => {});
    if (this.music && !this.musicTimer) this.loopMusic();
  }

  setMusic(on: boolean) {
    this.music = on;
    window.clearTimeout(this.musicTimer);
    this.musicTimer = 0;
    if (on && this.ctx) this.loopMusic();
  }

  suspend(hidden: boolean) {
    if (hidden) { this.stop(); void this.ctx?.suspend().catch(() => {}); }
    else void this.ctx?.resume().catch(() => {});
  }

  stop() {
    this.token++;
    this.element?.pause();
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    this.finish?.();
    this.finish = null;
  }

  /** 依序說完全部句子；新的呼叫會打斷前一個。 */
  async say(...parts: (string | Speech)[]): Promise<void> {
    this.stop();
    if (!this.voice || this.muted) return;
    const token = this.token;
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(0.03, this.ctx.currentTime, 0.1);
    for (const part of parts) {
      if (token !== this.token) return;
      const s: Speech = typeof part === "string" ? { text: part } : part;
      const played = s.clip && clips.has(s.clip) ? await this.playClip(s.clip) : false;
      if (token !== this.token) return;
      if (!played) await this.tts(s);
    }
    if (token === this.token && this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(0.1, this.ctx.currentTime, 0.5);
  }

  private playClip(id: string): Promise<boolean> {
    const el = this.element;
    if (!el) return Promise.resolve(false);
    return new Promise((resolve) => {
      let settled = false;
      const end = (ok: boolean) => {
        if (settled) return;
        settled = true;
        el.onended = el.onerror = null;
        window.clearTimeout(timer);
        resolve(ok);
      };
      const timer = window.setTimeout(() => end(true), 8000);
      this.finish = () => end(true);
      el.onended = () => end(true);
      el.onerror = () => end(false);
      el.src = `./audio/${id}.mp3`;
      el.play().catch(() => end(false));
    });
  }

  private tts({ text, lang = "zh" }: Speech): Promise<void> {
    if (!("speechSynthesis" in window)) return Promise.resolve();
    const voices = speechSynthesis.getVoices();
    const voice = lang === "en"
      ? voices.find((v) => v.lang === "en-US" && /Samantha|Google|Aria/.test(v.name)) ?? voices.find((v) => v.lang.startsWith("en"))
      : voices.find((v) => /zh[-_]TW|zh[-_]Hant/i.test(v.lang)) ?? voices.find((v) => v.lang.startsWith("zh"));
    if (voices.length && !voice) return Promise.resolve();
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === "en" ? "en-US" : "zh-TW";
      if (voice) u.voice = voice;
      u.rate = lang === "en" ? this.rate * 0.9 : this.rate;
      u.pitch = 1.1;
      let settled = false;
      const end = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve();
      };
      // 有些裝置不會回報語音結束，用字數估計上限。
      const timer = window.setTimeout(end, 1500 + text.length * 400);
      this.finish = end;
      u.onend = u.onerror = end;
      speechSynthesis.speak(u);
    });
  }

  note(freq: number, dur = 0.4, type: OscillatorType = "triangle", vol = 0.35, delay = 0, slideTo?: number) {
    const { ctx, master } = this;
    if (!ctx || !master || this.muted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** 木琴音色。 */
  mallet(freq: number, delay = 0, vol = 0.45) {
    this.note(freq, 0.9, "sine", vol, delay);
    this.note(freq * 4, 0.18, "sine", vol * 0.25, delay);
  }

  sfx = {
    tap: () => this.note(620, 0.09, "sine", 0.25, 0, 820),
    pop: () => { this.note(300, 0.12, "sine", 0.5, 0, 900); this.note(1500, 0.06, "square", 0.05, 0.02); },
    good: () => [523, 659, 784, 1047].forEach((f, i) => this.mallet(f, i * 0.09, 0.32)),
    oops: () => { this.note(330, 0.2, "sine", 0.25, 0, 262); },
    hop: () => this.note(380, 0.12, "sine", 0.16, 0, 620),
    splash: () => { this.note(700, 0.3, "sine", 0.3, 0, 140); this.note(1100, 0.18, "sine", 0.12, 0.08, 400); },
    win: () => [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => this.mallet(f, i * 0.12, 0.35)),
    slot: () => { this.note(240, 0.1, "triangle", 0.5); this.note(480, 0.12, "sine", 0.3, 0.05); },
    star: () => { this.mallet(1047, 0, 0.3); this.mallet(1568, 0.08, 0.25); },
  };

  private loopMusic() {
    const { ctx, musicGain } = this;
    if (!ctx || !musicGain) return;
    // 緩慢的五聲音階琶音，每次重新挑音，不會像短循環那樣煩人。
    const chords = [[262, 330, 392, 523], [220, 262, 330, 440], [175, 262, 349, 440], [196, 294, 392, 494]];
    let t = 0;
    for (const chord of chords) {
      for (let i = 0; i < 4; i++) {
        const f = chord[(i * 2 + (Math.random() < 0.3 ? 1 : 0)) % 4] * (i === 3 && Math.random() < 0.5 ? 2 : 1);
        const at = ctx.currentTime + t;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.5, at + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 1.8);
        o.connect(g).connect(musicGain);
        o.start(at);
        o.stop(at + 1.9);
        t += 0.55;
      }
    }
    this.musicTimer = window.setTimeout(() => this.loopMusic(), t * 1000);
  }
}

export const audio = new AudioKit();
