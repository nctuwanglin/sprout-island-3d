import { ColorMix, Xylophone } from "./art";
import { Balloons, Hanzi, SymbolApples, Trace } from "./language";
import { Castle, Memory, Robot } from "./logic";
import { Bubbles, Feed, Seesaw, Stones } from "./math";
import { FloatLab, Homes, Shadow } from "./science";
import type { GameContext, Stage } from "./stage";
import { PatternTrain, WordTrain, ZhuyinTrain } from "./train";

const REGISTRY: Record<string, new (ctx: GameContext) => Stage> = {
  balloons: Balloons, train: WordTrain, letters: Trace,
  feed: Feed, stones: Stones, bubbles: Bubbles, seesaw: Seesaw,
  apples: SymbolApples, blend: ZhuyinTrain, hanzi: Hanzi, strokes: Trace,
  homes: Homes, float: FloatLab, shadow: Shadow,
  robot: Robot, pattern: PatternTrain, castle: Castle, memory: Memory,
  xylo: Xylophone, mix: ColorMix,
};
export const createGame = (ctx: GameContext) => new REGISTRY[ctx.meta.id](ctx);
export const GAME_IDS = Object.keys(REGISTRY);
