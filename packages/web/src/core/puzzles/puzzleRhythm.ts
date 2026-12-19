/**
 * 思维动画讲解节奏规范（统一节奏规范，见升级方案第四节）：
 * - 每步播完、进入下一步前停顿 1.2s 给孩子消化；减弱动效下 0.6s。
 * - 讲解语音关闭时，每步停留时间取画面时长与阅读时长的较大者；
 *   阅读时长按约 240 字/分钟估算：say 去空白后的 Unicode 码点数 × 250ms，
 *   最低 3s，保证 60–120 字的讲解词能读完再进下一步。
 * - 讲解速度三档：正常 / 稍慢（动画 1.3 倍时长、语音 0.85 倍率）/
 *   慢放 0.5x（动画 2 倍时长、语音 0.7 倍率）。
 * - 减弱动效：画面变化不用连续补间/位移，改 150ms 淡入，不瞬时跳变。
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

/** 减弱动效下画面变化的淡入时长（毫秒），与全站短淡入规范一致。 */
export const REDUCED_FADE_MS = 150;

/** 讲解速度档位：正常 / 稍慢 / 慢放 0.5x。 */
export type PuzzleSpeed = 'normal' | 'slower' | 'slowest';

export interface PuzzleSpeedOption {
  id: PuzzleSpeed;
  /** 控件上给孩子看的档位名。 */
  label: string;
  /** 动画时长倍率（越大越慢）。 */
  motionScale: number;
  /** 叠在风格语速上的语音倍率（越小越慢）。 */
  rateScale: number;
}

/**
 * 三档速度的唯一事实来源：播放器时长、舞台 pace、语音倍率都从这里取，
 * 避免各处写死 1.3 / 0.85 后改一处漏一处。
 * 语音倍率只做叠加缩放，风格语速本身仍在 0.84–1.12 内不变；
 * narrator.setRateScale 的既有钳制为 0.6–1.4，0.7 在钳制范围内。
 */
export const PUZZLE_SPEEDS: readonly PuzzleSpeedOption[] = [
  { id: 'normal', label: '正常', motionScale: 1, rateScale: 1 },
  { id: 'slower', label: '稍慢', motionScale: 1.3, rateScale: 0.85 },
  { id: 'slowest', label: '慢放', motionScale: 2, rateScale: 0.7 },
];

export function puzzleSpeedOption(speed: PuzzleSpeed): PuzzleSpeedOption {
  return PUZZLE_SPEEDS.find((option) => option.id === speed) ?? PUZZLE_SPEEDS[0]!;
}

/** 循环切换下一档：正常 → 稍慢 → 慢放 → 正常。 */
export function nextPuzzleSpeed(speed: PuzzleSpeed): PuzzleSpeed {
  const index = PUZZLE_SPEEDS.findIndex((option) => option.id === speed);
  return PUZZLE_SPEEDS[(index + 1) % PUZZLE_SPEEDS.length]!.id;
}

/**
 * 一步画面的实际时长（毫秒）：
 * - 减弱动效：固定 150ms 淡入，与速度档无关（不再是 20ms 瞬跳）；
 * - 其余：motionMs × 档位动画倍率（慢放档为 2 倍，关键变换看得清）。
 */
export function motionDurationMs(motionMs: number, speed: PuzzleSpeed, reducedMotion: boolean): number {
  if (reducedMotion) return REDUCED_FADE_MS;
  return motionMs * puzzleSpeedOption(speed).motionScale;
}
