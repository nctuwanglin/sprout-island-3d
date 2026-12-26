/** 遊戲中的浮層：回家、題目、重聽、進度與提示氣泡。 */
export interface Hud {
  onRepeat: (() => void) | null;
  prompt(text: string): void;
  toast(text: string, good?: boolean): void;
  progress(done: number, total: number): void;
  reserveTop(): number;
  reserveBottom(): number;
  strip(text: string): void;
  /** 底部控制列（機器人指令、調色等） */
  controls(buttons: { label: string; aria: string; cls?: string; id?: string; onClick: () => void }[] | null): void;
}
