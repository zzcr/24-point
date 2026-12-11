/**
 * 思维动画讲解节奏规范（统一节奏规范，见升级方案第四节）：
 * - 每步播完、进入下一步前停顿 1.2s 给孩子消化；减弱动效下 0.6s。
 * - 讲解语音关闭时，每步停留时间取画面时长与阅读时长的较大者；
 *   阅读时长按约 240 字/分钟估算：say 去空白后的 Unicode 码点数 × 250ms，
 *   最低 3s，保证 60–120 字的讲解词能读完再进下一步。
 */

/** 步间消化停顿（毫秒）。 */
export const STEP_PAUSE_MS = 1200;

/** 减弱动效下的步间停顿（毫秒）。 */
export const REDUCED_STEP_PAUSE_MS = 600;

/** 阅读速度：每个码点 250ms，约合 240 字/分钟。 */
export const READING_MS_PER_CODEPOINT = 250;

/** 阅读时长下限（毫秒）：再短的讲解词也至少停留 3s。 */
export const MIN_READING_MS = 3000;

/** 步间停顿选择：减弱动效 0.6s，其余 1.2s。 */
export function stepPauseMs(reducedMotion: boolean): number {
  return reducedMotion ? REDUCED_STEP_PAUSE_MS : STEP_PAUSE_MS;
}

/**
 * 读完一段讲解词需要的时长（毫秒）。
 * 按去空白后的 Unicode 码点计数（代理对字符如 emoji 只算 1 个），
 * 每码点 250ms，最低 3s。
 */
export function readingMs(say: string): number {
  const codepoints = [...say.replace(/\s/gu, '')].length;
  return Math.max(MIN_READING_MS, codepoints * READING_MS_PER_CODEPOINT);
}

/**
 * 讲解语音关闭时一步的总停留时长（毫秒）：
 * 取画面时长（motionMs，含慢速/减弱动效换算后的实际时长）与阅读时长的较大者。
 */
export function silentStepMs(say: string, motionMs: number): number {
  return Math.max(motionMs, readingMs(say));
}
