/** 思维动画讲解语气预设（基于本机/浏览器中文语音，按意群断句与停顿层级模拟自然口语节奏）。 */

export type NarrationStyleId = 'teacher' | 'lively' | 'soft' | 'steady';
export type NarrationChunkMode = 'balanced' | 'short' | 'long';
export type NarrationBreakKind = 'clause' | 'sentence' | 'emphasis' | 'question' | 'end';

export interface NarrationVoicePick {
  prefer: readonly string[];
  avoid?: readonly string[];
}

export interface NarrationSegment {
  text: string;
  breakKind: NarrationBreakKind;
  /** 本句播完后的自然停顿（毫秒） */
  pauseAfterMs: number;
  /** 相对风格基础语速的微调倍率 */
  rateFactor: number;
  /** 相对风格基础音调的微调偏移 */
  pitchOffset: number;
}

export interface NarrationStyleConfig {
  id: NarrationStyleId;
  label: string;
  hint: string;
  rate: number;
  pitch: number;
  /** 0~1 */
  volume: number;
  /** 句末停顿基准（毫秒）；逗号等气口按比例缩短 */
  pauseMs: number;
  /** 句意起伏幅度 */
  pitchJitter: number;
  chunkMode: NarrationChunkMode;
  voicePick: NarrationVoicePick;
  /** @deprecated 兼容旧测试/调用，等同 voicePick.prefer */
  voiceHints: readonly string[];
}

export const NARRATION_STYLE_OPTIONS: readonly NarrationStyleConfig[] = [
  {
    id: 'teacher',
    label: '亲切老师',
    hint: '默认：自然断句、温和清晰，适合跟着想思路',
    rate: 0.96,
    pitch: 1.06,
    volume: 1,
    pauseMs: 240,
    pitchJitter: 0.025,
    chunkMode: 'balanced',
    voicePick: {
      prefer: ['xiaoxiao online', 'xiaoxiao', 'tingting', 'ting', 'google', 'huihui'],
      avoid: ['kangkang', 'yunjian', 'yunyang', 'male', '男'],
    },
    voiceHints: ['xiaoxiao', 'tingting', 'ting', 'huihui'],
  },
  {
    id: 'lively',
    label: '小新风',
    hint: '明快俏皮、短句轻快，更有互动感',
    rate: 1.12,
    pitch: 1.3,
    volume: 1,
    pauseMs: 120,
    pitchJitter: 0.05,
    chunkMode: 'short',
    voicePick: {
      prefer: ['yunxia online', 'xiaoyi online', 'yunxia', 'xiaoyi', 'child', 'kid', 'boy'],
      avoid: ['kangkang', 'yunjian', 'yunyang', 'yaoyao', 'meijia', 'male', '男'],
    },
    voiceHints: ['yunxia', 'xiaoyi', 'child', 'kid', 'boy'],
  },
  {
    id: 'soft',
    label: '志玲风',
    hint: '舒缓轻柔、句尾带温柔气口',
    rate: 0.84,
    pitch: 1.04,
    volume: 0.9,
    pauseMs: 320,
    pitchJitter: 0.03,
    chunkMode: 'long',
    voicePick: {
      prefer: ['xiaochen online', 'xiaohan online', 'yaoyao', 'meijia', 'sinji', 'xiaoxiao', 'huihui'],
      avoid: ['yunxia', 'kangkang', 'yunjian', 'yunyang', 'child', 'kid', 'male', '男'],
    },
    voiceHints: ['yaoyao', 'meijia', 'sinji', 'huihui'],
  },
  {
    id: 'steady',
    label: '稳重老师',
    hint: '沉稳从容、重点停顿分明，适合听算理',
    rate: 0.9,
    pitch: 0.9,
    volume: 1,
    pauseMs: 270,
    pitchJitter: 0.015,
    chunkMode: 'balanced',
    voicePick: {
      prefer: ['yunxi online', 'yunyang online', 'yunjian', 'kangkang', 'male', '男'],
      avoid: ['yunxia', 'child', 'kid'],
    },
    voiceHints: ['yunjian', 'kangkang', 'male', '男'],
  },
] as const;

const STYLE_MAP = Object.fromEntries(NARRATION_STYLE_OPTIONS.map((item) => [item.id, item])) as Record<
  NarrationStyleId,
  NarrationStyleConfig
>;

export function isNarrationStyleId(value: unknown): value is NarrationStyleId {
  return typeof value === 'string' && value in STYLE_MAP;
}

export function getNarrationStyle(id: NarrationStyleId | null | undefined): NarrationStyleConfig {
  if (id && isNarrationStyleId(id)) return STYLE_MAP[id];
  return STYLE_MAP.teacher;
}

const OPERATOR_READINGS: ReadonlyArray<readonly [RegExp, string]> = [
  [/×/g, ' 乘 '],
  [/÷/g, ' 除以 '],
  [/\+/g, ' 加 '],
  [/(\d)\s*-\s*(\d)/g, '$1 减 $2'],
  [/=/g, ' 等于 '],
  [/≠/g, ' 不等于 '],
  [/≈/g, ' 约等于 '],
  [/≥/g, ' 大于等于 '],
  [/≤/g, ' 小于等于 '],
  [/>/g, ' 大于 '],
  [/</g, ' 小于 '],
];

const DISCOURSE_BREAK_RE =
  /(?<=[\u4e00-\u9fa50-9])(?=(?:所以|因此|也就是说|但是|不过|原来|然后|接着|最后|发现|你看|记住))/g;
const MODAL_ENDING_RE = /[吗呢吧啊呀啦哟哦嘛哇][。！？!?…]*$/;

function normalizeOperators(text: string): string {
  let normalized = text.replace(/\s+/g, ' ').trim();
  for (const [pattern, reading] of OPERATOR_READINGS) {
    normalized = normalized.replace(pattern, reading);
  }
  return normalized
    .replace(/(\d+(?:\.\d+)?)\s*[~～]\s*(\d+(?:\.\d+)?)/g, '$1 到 $2')
    .replace(/(\d+(?:\.\d+)?)\s*%/g, '百分之 $1')
    .replace(/(\d+(?:\.\d+)?)\s*°/g, '$1 度')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function splitLongClause(clause: string, maxLen: number): string[] {
  if (clause.length <= maxLen) return [clause];
  const parts = clause
    .split(DISCOURSE_BREAK_RE)
    .map((item) => item.trim())
    .filter(Boolean);
  if (parts.length <= 1) return [clause];

  const merged: string[] = [];
  for (const part of parts) {
    const prev = merged[merged.length - 1];
    if (prev && prev.length + part.length <= maxLen && prev.length < 6) {
      merged[merged.length - 1] = `${prev}${part}`;
    } else {
      merged.push(part);
    }
  }
  return merged;
}

function splitChunks(text: string, mode: NarrationChunkMode): string[] {
  const maxClauseLen = mode === 'short' ? 14 : mode === 'long' ? 24 : 18;
  const primaryPattern = mode === 'long' ? /(?<=[。！？；!?…])\s*/ : /(?<=[。！？；!?…，,：:])\s*/;

  const rawParts = text
    .split(primaryPattern)
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => splitLongClause(part, maxClauseLen));

  // 合并过短的非句末碎片（如「先看，」），避免读起来一顿一顿像机器人
  const result: string[] = [];
  const minClauseLen = mode === 'short' ? 3 : 5;
  for (const part of rawParts) {
    const prev = result[result.length - 1];
    const prevIsSentenceEnd = prev ? /[。！？；!?…]$/.test(prev) : true;
    if (prev && !prevIsSentenceEnd && prev.length < minClauseLen && prev.length + part.length <= maxClauseLen) {
      result[result.length - 1] = `${prev}${part}`;
    } else {
      result.push(part);
    }
  }

  return result;
}

function flavorChunk(chunk: string, styleId: NarrationStyleId, index: number, total: number): string {
  const next = chunk.trim();
  if (!next) return next;

  const isLast = index === total - 1;
  const hasModal = MODAL_ENDING_RE.test(next);

  if (styleId === 'lively') {
    if (isLast && !hasModal && !/[？?]$/.test(next)) {
      const body = next.replace(/[。！？!?]*$/, '');
      return body.length >= 4 ? `${body}啦！` : `${body}！`;
    }
    return next;
  }

  if (styleId === 'soft') {
    if (isLast && !hasModal && !/[？?]$/.test(next)) {
      const body = next.replace(/[。！？!?]*$/, '');
      return body.length >= 4 ? `${body}哦。` : next;
    }
    return next;
  }

  if (styleId === 'steady') {
    return next.replace(/！/g, '。');
  }

  return next;
}

function detectBreakKind(chunk: string, isLast: boolean): NarrationBreakKind {
  if (isLast) return 'end';
  if (/[？?]$/.test(chunk)) return 'question';
  if (/[！!…]$/.test(chunk)) return 'emphasis';
  if (/[。；;]$/.test(chunk)) return 'sentence';
  return 'clause';
}

function prosodyForSegment(
  chunk: string,
  breakKind: NarrationBreakKind,
  style: NarrationStyleConfig,
  isLast: boolean,
): NarrationSegment {
  const jitter = style.pitchJitter;
  let pauseAfterMs = 0;
  let rateFactor = 1;
  let pitchOffset = 0;

  if (breakKind === 'question') {
    pauseAfterMs = Math.round(style.pauseMs * 1.25);
    rateFactor = 0.98;
    pitchOffset = Math.max(0.04, jitter * 1.3);
  } else if (breakKind === 'emphasis') {
    pauseAfterMs = Math.round(style.pauseMs * 1.12);
    rateFactor = 1.03;
    pitchOffset = Math.max(0.03, jitter);
  } else if (breakKind === 'sentence') {
    pauseAfterMs = style.pauseMs;
    rateFactor = 0.98;
    pitchOffset = -jitter * 0.6;
  } else if (breakKind === 'clause') {
    // 逗号/冒号处给轻气口停顿，语调微微上扬表示“还没说完”
    pauseAfterMs = Math.round(style.pauseMs * 0.44);
    rateFactor = 1.01;
    pitchOffset = jitter * 0.45;
  } else {
    // 句尾自然收住
    pauseAfterMs = 0;
    rateFactor = /[！!]$/.test(chunk) ? 1.01 : 0.96;
    pitchOffset = /[？?]$/.test(chunk) ? Math.max(0.04, jitter) : /[！!]$/.test(chunk) ? jitter * 0.6 : -jitter * 0.8;
  }

  if (isLast) pauseAfterMs = 0;

  return {
    text: chunk,
    breakKind,
    pauseAfterMs,
    rateFactor,
    pitchOffset,
  };
}

/** 生成带自然断句、气口停顿层级与句意语调微调的朗读片段。 */
export function prepareNarrationSegments(text: string, styleId: NarrationStyleId = 'teacher'): NarrationSegment[] {
  const style = getNarrationStyle(styleId);
  const normalized = normalizeOperators(text);
  if (!normalized) return [];

  const rawChunks = splitChunks(normalized, style.chunkMode);
  const flavored = (rawChunks.length ? rawChunks : [normalized])
    .map((chunk, index, list) => flavorChunk(chunk, style.id, index, list.length))
    .filter(Boolean);

  return flavored.map((chunk, index, list) => {
    const isLast = index === list.length - 1;
    const breakKind = detectBreakKind(chunk, isLast);
    return prosodyForSegment(chunk, breakKind, style, isLast);
  });
}

/** 口语化符号，并按风格做分句与语气词塑造。 */
export function prepareNarrationText(text: string, styleId: NarrationStyleId = 'teacher'): string[] {
  return prepareNarrationSegments(text, styleId).map((segment) => segment.text);
}
