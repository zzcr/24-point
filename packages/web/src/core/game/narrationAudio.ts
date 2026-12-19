import type { NarrationStyleId } from './narrationStyle';

export interface NarrationNeuralVoiceProfile {
  /** Edge / Azure Neural 中文音色名 */
  edgeVoice: string;
  /** SSML 情感风格（支持时生效） */
  edgeStyle?: string;
  edgeRate: string;
  edgePitch: string;
  /** OpenAI 兼容 / CosyVoice / Fish Speech / ChatTTS 接口音色名 */
  apiVoice: string;
  /** 传给支持指令/情感控制的神经语音引擎（如 CosyVoice2 / ChatTTS）的语气提示 */
  promptHint: string;
}

export interface NarrationAudioManifest {
  version: number;
  provider: string;
  format: 'mp3' | 'opus' | 'ogg';
  entries: Record<string, string>;
}

export const NARRATION_PREVIEW_LINE =
  '我们先看小仓库，再看大仓库是它的 4 倍。想想看，多出的 3 份正好对应差值，一除就能算出答案。';

export const NARRATION_NEURAL_VOICES: Record<NarrationStyleId, NarrationNeuralVoiceProfile> = {
  teacher: {
    edgeVoice: 'zh-CN-XiaoxiaoNeural',
    edgeStyle: 'affectionate',
    edgeRate: '-4%',
    edgePitch: '+0Hz',
    apiVoice: 'zh-teacher',
    promptHint: '亲切自然的小学数学女老师，语速适中，在逗号处轻缓停顿，耐心引导孩子思考',
  },
  lively: {
    edgeVoice: 'zh-CN-YunxiaNeural',
    edgeStyle: 'cheerful',
    edgeRate: '+6%',
    edgePitch: '+2Hz',
    apiVoice: 'zh-lively',
    promptHint: '活泼俏皮的少年声音，语气轻快有好奇心，像小伙伴一起解题',
  },
  soft: {
    edgeVoice: 'zh-CN-XiaohanNeural',
    edgeStyle: 'gentle',
    edgeRate: '-8%',
    edgePitch: '+1Hz',
    apiVoice: 'zh-soft',
    promptHint: '温柔舒缓的姐姐声音，轻声细语，句尾自然柔和，让人放松',
  },
  steady: {
    edgeVoice: 'zh-CN-YunxiNeural',
    edgeStyle: 'calm',
    edgeRate: '-5%',
    edgePitch: '-1Hz',
    apiVoice: 'zh-steady',
    promptHint: '沉稳清晰的男老师声音，节奏从容，重点处自然停顿强调算理',
  },
};

export function canonicalizeNarrationForAudio(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * 确定性 64 位 FNV-1a 哈希（双 32 位拼接，16 位十六进制），
 * 在浏览器和 Node.js 离线生成脚本中结果完全一致，无需异步 SubtleCrypto。
 */
export function narrationAudioKey(text: string, styleId: NarrationStyleId): string {
  const canonical = `${styleId}|${canonicalizeNarrationForAudio(text)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let index = 0; index < canonical.length; index += 1) {
    const code = canonical.charCodeAt(index);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + ((index + 1) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${styleId}/${part1}${part2}`;
}

export function resolveManifestAudioUrl(
  manifest: NarrationAudioManifest | null,
  text: string,
  styleId: NarrationStyleId,
  baseUrl = '/',
): string | null {
  if (!manifest?.entries) return null;
  const key = narrationAudioKey(text, styleId);
  const relative = manifest.entries[key];
  if (!relative) return null;
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${prefix}audio/narration/${relative.replace(/^\/+/, '')}`;
}
