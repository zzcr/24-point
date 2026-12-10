/**
 * 倒计时分级提醒（第三批第 15 项）：纯函数，不依赖计时循环，方便单测。
 *
 * 分级：
 * - 正常：剩余 > 60 秒；
 * - 提醒（黄）：剩余 ≤ 60 秒且 > 15 秒，配文案“还剩 1 分钟”；
 * - 紧急（红 + 脉冲）：剩余 ≤ 15 秒（保持现有脉冲）。
 * 非倒计时对局（timeLimitMs 为 null）永远是正常档。
 *
 * tick 音节奏（只在整秒边界触发，调用方保证 next < prev）：
 * - 30 秒 → 每 2 秒一声（30、28、…、12）；
 * - 10 秒 → 每秒一声（10、9、…、1），与原有行为一致。
 */

/** 提醒档阈值：剩余 ≤ 60 秒变黄。 */
export const COUNTDOWN_WARNING_MS = 60_000;
/** 紧急档阈值：剩余 ≤ 15 秒变红 + 脉冲（原有行为）。 */
export const COUNTDOWN_URGENT_MS = 15_000;
/** tick 音开始的剩余秒数。 */
export const COUNTDOWN_TICK_START_SEC = 30;
/** tick 音加密的剩余秒数：≤ 10 秒每秒一声。 */
export const COUNTDOWN_TICK_FAST_SEC = 10;

export type CountdownLevel = 'normal' | 'warning' | 'urgent';

/** 按剩余毫秒算出当前分级；timeLimitMs 为 null 表示不限时对局。 */
export function countdownLevel(remainingMs: number, hasTimeLimit: boolean): CountdownLevel {
  if (!hasTimeLimit) return 'normal';
  if (remainingMs <= COUNTDOWN_URGENT_MS) return 'urgent';
  if (remainingMs <= COUNTDOWN_WARNING_MS) return 'warning';
  return 'normal';
}

/**
 * 这一秒边界是否该响一声 tick。
 * @param prevRemainingSec 上一拍的剩余整秒（ceil）
 * @param nextRemainingSec 这一拍的剩余整秒（ceil）
 */
export function shouldPlayCountdownTick(prevRemainingSec: number, nextRemainingSec: number): boolean {
  if (nextRemainingSec <= 0 || nextRemainingSec >= prevRemainingSec) return false;
  if (nextRemainingSec > COUNTDOWN_TICK_START_SEC) return false;
  if (nextRemainingSec <= COUNTDOWN_TICK_FAST_SEC) return true;
  return nextRemainingSec % 2 === 0;
}
