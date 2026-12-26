import { pickSkills } from "../core/store";
import type { GameContext } from "./stage";
export { ease, pick, rand, sample, shuffle } from "../core/engine";

/** 依這個孩子的紀錄抽題，常錯的會更常出現。 */
export function pickSkillsFor<T>(ctx: GameContext, items: readonly T[], nameOf: (t: T) => string, n: number): T[] {
  return pickSkills(ctx.profile, items, (t) => `${ctx.meta.id}:${nameOf(t)}`, n);
}
