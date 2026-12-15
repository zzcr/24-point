/**
 * 星芽消消乐称赞语音：浏览器 SpeechSynthesis 中文 TTS 兜底路线。
 * 只播中称赞（L2）以上短句；新句打断旧句（cancel 后播，永不排队）；
 * 延迟 120ms 避让消除音效；TTS 不可用时静默降级为纯文字称赞。
 * 选音复用 narrator 的 pickChineseVoice + lively 童声 hints。
 * 静态预生成神经语音为后续增强，本轮不做。
 */
import { getNarrationStyle } from '@/core/game/narrationStyle';
import { pickChineseVoice } from './narrator';

export interface PraiseVoiceSynth {
  speak: (utterance: SpeechSynthesisUtterance) => void;
  cancel: () => void;
  getVoices: () => SpeechSynthesisVoice[];
}

export interface PraiseVoiceDeps {
  /** 惰性取 synth（浏览器单例每次现取，测试可注入假实现）。 */
  getSynth?: () => PraiseVoiceSynth | null;
  createUtterance?: (text: string) => SpeechSynthesisUtterance;
}

/** 称赞等级 → 语速/音调：级别越高越明快，童趣但不尖。 */
export function praiseVoiceParams(level: number): { rate: number; pitch: number } {
  if (level >= 4) return { rate: 1.15, pitch: 1.25 };
  if (level === 3) return { rate: 1.12, pitch: 1.2 };
  return { rate: 1.08, pitch: 1.15 };
}

export const PRAISE_VOICE_PREVIEW_LINE = '星星连成线';

export function createPraiseVoice(deps: PraiseVoiceDeps = {}) {
  const getSynth =
    deps.getSynth ??
    (() => (typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null));
  const createUtterance = deps.createUtterance ?? ((text: string) => new SpeechSynthesisUtterance(text));
  let pendingTimer: ReturnType<typeof setTimeout> | 0 = 0;

  function speakNow(text: string, level: number): boolean {
    const synth = getSynth();
    if (!synth || !text) return false;
    try {
      const utter = createUtterance(text);
      utter.lang = 'zh-CN';
      const { rate, pitch } = praiseVoiceParams(level);
      utter.rate = rate;
      utter.pitch = pitch;
      utter.volume = 1;
      const voice = pickChineseVoice(synth.getVoices(), getNarrationStyle('lively').voicePick);
      if (voice) utter.voice = voice;
      synth.speak(utter);
      return true;
    } catch {
      // 解锁失败/音色异常静默降级，不报错不弹窗。
      return false;
    }
  }

  return {
    /** 播报称赞：先 cancel 打断旧句，120ms 后播新句避让消除音效。 */
    speak(text: string, level: number): void {
      if (level < 2) return;
      const synth = getSynth();
      if (!synth) return;
      if (pendingTimer) globalThis.clearTimeout(pendingTimer);
      try {
        synth.cancel();
      } catch {
        /* 忽略 */
      }
      pendingTimer = globalThis.setTimeout(() => {
        pendingTimer = 0;
        speakNow(text, level);
      }, 120);
    },
    /** 试听/开启手势内立即播一句，同时完成 iOS 首次解锁。 */
    preview(): void {
      if (pendingTimer) globalThis.clearTimeout(pendingTimer);
      pendingTimer = 0;
      const synth = getSynth();
      try {
        synth?.cancel();
      } catch {
        /* 忽略 */
      }
      speakNow(PRAISE_VOICE_PREVIEW_LINE, 2);
    },
    /** 离开游戏/切后台/关开关立即停。 */
    cancel(): void {
      if (pendingTimer) globalThis.clearTimeout(pendingTimer);
      pendingTimer = 0;
      try {
        getSynth()?.cancel();
      } catch {
        /* 忽略 */
      }
    },
  };
}

export const praiseVoice = createPraiseVoice();
