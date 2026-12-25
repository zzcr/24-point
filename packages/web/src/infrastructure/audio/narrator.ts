/**
 * 中文语音讲解引擎（三层降级架构）：
 * 1. 静态预生成真人级神经语音（public/audio/narration/manifest.json），零延迟、支持离线与慢速播放；
 * 2. 可选后端神经语音接口（VITE_TTS_API_URL，兼容 CosyVoice / Fish Speech / ChatTTS / OpenAI /v1/audio/speech）；
 * 3. 浏览器 SpeechSynthesis 兜底（优先 Online/Natural 神经音色，按意群断句与停顿层级模拟自然口语）。
 */
import { ofetch } from 'ofetch';
import { onNarrationSettings } from './narrationSettings';
import {
  NARRATION_NEURAL_VOICES,
  narrationAudioKey,
  resolveManifestAudioUrl,
  type NarrationAudioManifest,
} from '@/core/game/narrationAudio';
import {
  getNarrationStyle,
  prepareNarrationSegments,
  prepareNarrationText,
  type NarrationStyleId,
  type NarrationVoicePick,
} from '@/core/game/narrationStyle';

export type NarrationEngineTier = 'static' | 'api' | 'browser';

export interface NeuralTtsApiConfig {
  url: string;
  model?: string;
  apiKey?: string;
}

const MAX_BLOB_CACHE = 64;
const TTS_API_TIMEOUT_MS = 6500;

function readEnvTtsConfig(): NeuralTtsApiConfig | null {
  const url = String(import.meta.env.VITE_TTS_API_URL ?? '').trim();
  if (!url) return null;
  const model = String(import.meta.env.VITE_TTS_MODEL ?? 'cosyvoice-v2').trim();
  const apiKey = String(import.meta.env.VITE_TTS_API_KEY ?? '').trim();
  return { url, model: model || undefined, apiKey: apiKey || undefined };
}

function getBaseUrl(): string {
  return String(import.meta.env.BASE_URL ?? '/');
}

class Narrator {
  private enabled = true;
  private styleId: NarrationStyleId = 'teacher';
  /** 叠在风格 rate 上的缩放（稍慢 0.85、慢放 0.7；风格语速 0.84–1.12 不变） */
  private rateScale = 1;
  private resolveCurrent: (() => void) | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private activeAbort: AbortController | null = null;
  private speakToken = 0;

  private manifestPromise: Promise<NarrationAudioManifest | null> | null = null;
  private manifestCache: NarrationAudioManifest | null | undefined = undefined;
  private apiConfig: NeuralTtsApiConfig | null = readEnvTtsConfig();
  private blobCache = new Map<string, string>();
  private lastEngine: NarrationEngineTier = 'browser';
  private voiceUnlocked = false;


  /**
   * 预热/解锁语音：刷新后第一次播放首段无声的根因是 speak 先异步拉清单，
   * 到真正 synth.speak 时已脱离点击手势，iOS 把首段吞掉，后续段清单已缓存才有声。
   * 在点击手势内同步调用 prime(unlock=true) 发一条静音 utterance 解锁，
   * 并提前拉清单与 voices；页面挂载时 prime() 只预热不发声。
   */
  prime(unlock = false): void {
    if (typeof window === 'undefined') return;
    void this.loadManifest();
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.getVoices();
    if (!unlock || this.voiceUnlocked || !this.enabled) return;
    this.voiceUnlocked = true;
    try {
      synth.resume();
      const utter = new SpeechSynthesisUtterance(' ');
      utter.volume = 0;
      utter.lang = 'zh-CN';
      synth.speak(utter);
    } catch { /* 解锁失败不影响后续朗读重试 */ }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.cancel();
  }

  setStyle(styleId: NarrationStyleId): void {
    this.styleId = styleId;
  }

  /** 运行时配置或关闭自托管神经语音接口（如 CosyVoice / Fish Speech / ChatTTS）。 */
  configureTtsApi(config: NeuralTtsApiConfig | null): void {
    this.apiConfig = config?.url?.trim() ? config : null;
  }

  getLastEngine(): NarrationEngineTier {
    return this.lastEngine;
  }

  /** 预加载静态神经语音清单（静默失败，不影响离线/纯浏览器模式）。 */
  async loadManifest(): Promise<NarrationAudioManifest | null> {
    if (this.manifestCache !== undefined) return this.manifestCache;
    if (typeof window === 'undefined') {
      this.manifestCache = null;
      return null;
    }
    if (!this.manifestPromise) {
      const base = getBaseUrl();
      const prefix = base.endsWith('/') ? base : `${base}/`;
      this.manifestPromise = ofetch<NarrationAudioManifest>(`${prefix}audio/narration/manifest.json`, {
        responseType: 'json',
        retry: 0,
        timeout: 2500,
      })
        .then((data) => {
          this.manifestCache = data && typeof data.entries === 'object' ? data : null;
          return this.manifestCache;
        })
        .catch(() => {
          this.manifestCache = null;
          return null;
        });
    }
    return this.manifestPromise;
  }

  /** @deprecated 改用 setRateScale；保留以兼容旧调用，按绝对语速近似换算 */
  setRate(rate: number): void {
    const base = getNarrationStyle(this.styleId).rate;
    this.rateScale = base > 0 ? rate / base : 1;
  }

  setRateScale(scale: number): void {
    this.rateScale = Math.min(1.4, Math.max(0.6, scale));
    if (this.activeAudio) {
      this.activeAudio.playbackRate = this.rateScale;
    }
  }

  cancel(): void {
    this.speakToken += 1;
    this.activeAbort?.abort();
    this.activeAbort = null;
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.removeAttribute('src');
        this.activeAudio.load();
      } catch {
        // 忽略清理异常
      }
      this.activeAudio = null;
    }
    this.resolveCurrent?.();
    this.resolveCurrent = null;
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  async speak(text: string): Promise<void> {
    const synthBusy = typeof window !== 'undefined' && Boolean(window.speechSynthesis?.speaking || window.speechSynthesis?.pending);
    if (this.activeAudio || synthBusy) this.cancel();
    else { this.speakToken += 1; this.resolveCurrent?.(); this.resolveCurrent = null; }
    if (!this.enabled || !text.trim()) return;
    if (typeof window === 'undefined') return;

    const token = this.speakToken;
    const style = getNarrationStyle(this.styleId);

    // Tier 1: 优先播放预生成的真人级静态神经语音
    const manifest = await this.loadManifest();
    if (token !== this.speakToken || !this.enabled) return;

    const staticUrl = resolveManifestAudioUrl(manifest, text, this.styleId, getBaseUrl());
    if (staticUrl) {
      const played = await this.playAudioUrl(staticUrl, style.volume, token);
      if (played) {
        this.lastEngine = 'static';
        return;
      }
      if (token !== this.speakToken || !this.enabled) return;
    }

    // Tier 2: 若配置了神经语音接口（CosyVoice / Fish Speech / ChatTTS / OpenAI 兼容），实时合成并缓存
    if (this.apiConfig) {
      const blobUrl = await this.fetchNeuralAudio(text, this.styleId, token);
      if (token !== this.speakToken || !this.enabled) return;
      if (blobUrl) {
        const played = await this.playAudioUrl(blobUrl, style.volume, token);
        if (played) {
          this.lastEngine = 'api';
          return;
        }
        if (token !== this.speakToken || !this.enabled) return;
      }
    }

    // Tier 3: 浏览器 SpeechSynthesis 兜底（优先神经语音 + 意群断句与气口停顿）
    this.lastEngine = 'browser';
    await this.speakWithBrowserSynth(text, token);
  }

  /** 设置页试听：不受 enabled 开关影响，但会取消当前讲解。 */
  async preview(text: string, styleId?: NarrationStyleId): Promise<void> {
    if (typeof window === 'undefined') return;
    const previousEnabled = this.enabled;
    const previousStyle = this.styleId;
    try {
      if (styleId) this.styleId = styleId;
      this.enabled = true;
      await this.speak(text);
    } finally {
      this.enabled = previousEnabled;
      this.styleId = previousStyle;
    }
  }

  private async fetchNeuralAudio(text: string, styleId: NarrationStyleId, token: number): Promise<string | null> {
    const config = this.apiConfig;
    if (!config) return null;

    const cacheKey = narrationAudioKey(text, styleId);
    const cached = this.blobCache.get(cacheKey);
    if (cached) {
      // 刷新 LRU 顺序
      this.blobCache.delete(cacheKey);
      this.blobCache.set(cacheKey, cached);
      return cached;
    }

    const profile = NARRATION_NEURAL_VOICES[styleId];
    const spokenText = prepareNarrationText(text, styleId).join(' ');
    const controller = new AbortController();
    this.activeAbort = controller;

    try {
      const headers: Record<string, string> = {};
      if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;

      const blob = await ofetch<Blob, 'blob'>(config.url, {
        method: 'POST',
        headers,
        body: {
          model: config.model ?? 'cosyvoice-v2',
          input: spokenText || text,
          voice: profile.apiVoice,
          instructions: profile.promptHint,
          style: styleId,
          response_format: 'mp3',
        },
        responseType: 'blob',
        signal: controller.signal,
        timeout: TTS_API_TIMEOUT_MS,
        retry: 0,
      });

      if (token !== this.speakToken || !blob || blob.size === 0) return null;

      const objectUrl = URL.createObjectURL(blob);
      this.blobCache.set(cacheKey, objectUrl);
      if (this.blobCache.size > MAX_BLOB_CACHE) {
        const oldestKey = this.blobCache.keys().next().value;
        if (oldestKey) {
          const oldestUrl = this.blobCache.get(oldestKey);
          this.blobCache.delete(oldestKey);
          if (oldestUrl) URL.revokeObjectURL(oldestUrl);
        }
      }
      return objectUrl;
    } catch {
      return null;
    } finally {
      if (this.activeAbort === controller) this.activeAbort = null;
    }
  }

  private playAudioUrl(url: string, volume: number, token: number): Promise<boolean> {
    if (typeof Audio === 'undefined') return Promise.resolve(false);

    return new Promise((resolve) => {
      let settled = false;
      const audio = new Audio(url);
      audio.preload = 'auto';
      audio.volume = Math.min(1, Math.max(0.4, volume));
      audio.playbackRate = this.rateScale;
      this.activeAudio = audio;

      const finish = (ok: boolean): void => {
        if (settled) return;
        settled = true;
        if (this.activeAudio === audio) this.activeAudio = null;
        if (this.resolveCurrent === cancelFinish) this.resolveCurrent = null;
        audio.onended = null;
        audio.onerror = null;
        resolve(ok);
      };
      const cancelFinish = (): void => finish(true);
      this.resolveCurrent = cancelFinish;

      if (token !== this.speakToken) {
        finish(true);
        return;
      }

      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      const playResult = audio.play();
      if (playResult && typeof playResult.catch === 'function') {
        playResult.catch(() => finish(false));
      }
    });
  }

  private async speakWithBrowserSynth(text: string, token: number): Promise<void> {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    const style = getNarrationStyle(this.styleId);
    const segments = prepareNarrationSegments(text, this.styleId);
    if (!segments.length) return;

    const synth = window.speechSynthesis;
    const voices = await loadVoices(synth);
    if (token !== this.speakToken || !this.enabled) return;

    const voice = pickChineseVoice(voices, style.voicePick);
    const rate = Math.min(1.38, Math.max(0.55, style.rate * this.rateScale));
    const pitch = Math.min(1.35, Math.max(0.82, style.pitch));

    // 现代神经语音（Online/Natural/Google）自带完整上下文韵律与标点停顿，
    // 整段单次朗读可彻底避免切句拼接导致的音色跳变与突兀停顿。
    if (voice && isNeuralBrowserVoice(voice)) {
      const fullText = segments.map((segment) => segment.text).join('');
      await this.speakChunk(synth, fullText, rate, pitch, style.volume, voice, token);
      return;
    }

    // 传统本机语音仅按完整句末分句，且全程锁定同一语速与音调，保证前后声线一致不跳音。
    const sentences = mergeToSentences(segments);
    for (let index = 0; index < sentences.length; index += 1) {
      if (token !== this.speakToken || !this.enabled) return;
      const sentence = sentences[index]!;
      await this.speakChunk(synth, sentence.text, rate, pitch, style.volume, voice, token);
      if (token !== this.speakToken || !this.enabled) return;
      if (index < sentences.length - 1 && sentence.pauseAfterMs > 0) {
        await sleep(sentence.pauseAfterMs, () => token !== this.speakToken);
      }
    }
  }

  private speakChunk(
    synth: SpeechSynthesis,
    text: string,
    rate: number,
    pitch: number,
    volume: number,
    voice: SpeechSynthesisVoice | null,
    token: number,
  ): Promise<void> {
    return new Promise((resolve) => {
      let settled = false;
      let guardTimer = 0;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        if (guardTimer) window.clearTimeout(guardTimer);
        if (this.resolveCurrent === finish) this.resolveCurrent = null;
        resolve();
      };
      this.resolveCurrent = finish;

      if (token !== this.speakToken) {
        finish();
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = rate;
      utter.pitch = pitch;
      utter.volume = Math.min(1, Math.max(0.4, volume));
      if (voice) utter.voice = voice;
      let started = false;
      let retried = false;
      utter.onstart = () => { started = true; };
      utter.onend = finish;
      utter.onerror = () => {
        // 首段偶发被系统取消（未真正开念就报错）：同段重试一次，不丢首段。
        if (!started && !retried && token === this.speakToken && this.enabled) {
          retried = true;
          window.setTimeout(() => { if (token === this.speakToken && this.enabled) synth.speak(utter); else finish(); }, 120);
          return;
        }
        finish();
      };
      synth.speak(utter);
      // 慢语速需要更长保底，避免被过早打断
      const guardMs = Math.min(26000, 1800 + text.length * (340 / Math.max(0.55, rate)));
      guardTimer = window.setTimeout(finish, guardMs);
    });
  }
}

function isNeuralBrowserVoice(voice: SpeechSynthesisVoice): boolean {
  return /natural|neural|online|google/i.test(voice.name);
}

function mergeToSentences(
  segments: ReadonlyArray<{ text: string; breakKind: string; pauseAfterMs: number }>,
): Array<{ text: string; pauseAfterMs: number }> {
  const merged: Array<{ text: string; pauseAfterMs: number }> = [];
  let buffer = '';
  for (let index = 0; index < segments.length; index += 1) {
    const seg = segments[index]!;
    buffer += seg.text;
    const isEndOfSentence = seg.breakKind !== 'clause' || index === segments.length - 1;
    if (isEndOfSentence) {
      merged.push({ text: buffer, pauseAfterMs: seg.pauseAfterMs });
      buffer = '';
    }
  }
  return merged;
}

function loadVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const immediate = synth.getVoices();
  if (immediate.length > 0) return Promise.resolve(immediate);

  return new Promise((resolve) => {
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      synth.removeEventListener?.('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener?.('voiceschanged', finish);
    window.setTimeout(finish, 900);
  });
}

function sleep(ms: number, shouldAbort: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(), ms);
    const poll = window.setInterval(() => {
      if (!shouldAbort()) return;
      window.clearTimeout(timer);
      window.clearInterval(poll);
      resolve();
    }, 40);
    window.setTimeout(() => window.clearInterval(poll), ms + 50);
  });
}

function scoreChineseVoice(voice: SpeechSynthesisVoice, pick: NarrationVoicePick): number {
  const haystack = `${voice.lang} ${voice.name}`;
  let score = 0;

  pick.prefer.forEach((hint, index) => {
    if (new RegExp(hint, 'i').test(haystack)) {
      score += 100 - index * 8;
    }
  });

  for (const hint of pick.avoid ?? []) {
    if (new RegExp(hint, 'i').test(haystack)) score -= 60;
  }

  // 强优先现代神经语音（如 Edge Online Natural / Google），降权老旧机械 SAPI5 Desktop 语音
  if (/natural|neural|online/i.test(voice.name)) score += 45;
  if (/google/i.test(voice.name)) score += 24;
  if (/desktop|compact|espeak|eloquence/i.test(voice.name)) score -= 28;

  if (/zh-cn|cmn-hans/i.test(voice.lang)) score += 8;
  if (/zh-tw|zh-hk|cmn-hant/i.test(voice.lang)) score += 2;

  return score;
}

function isVoicePick(value: NarrationVoicePick | readonly string[]): value is NarrationVoicePick {
  return !Array.isArray(value) && Array.isArray((value as NarrationVoicePick).prefer);
}

export function pickChineseVoice(
  voices: SpeechSynthesisVoice[],
  pick: NarrationVoicePick | readonly string[] = [],
): SpeechSynthesisVoice | null {
  const options: NarrationVoicePick = isVoicePick(pick) ? pick : { prefer: pick };
  const chinese = voices.filter((voice) => /zh|cmn|chinese/i.test(`${voice.lang} ${voice.name}`));
  if (!chinese.length) return null;

  const ranked = [...chinese].sort(
    (left, right) => scoreChineseVoice(right, options) - scoreChineseVoice(left, options),
  );
  const best = ranked[0];
  if (best && scoreChineseVoice(best, options) > 0) return best;

  return (
    chinese.find((voice) => /natural|neural|online|xiaoxiao|tingting|sinji|meijia|female|女/i.test(voice.name)) ??
    chinese.find((voice) => voice.lang.toLowerCase().startsWith('zh-cn')) ??
    chinese[0] ??
    null
  );
}

export function chineseVoiceReady(): boolean | null {
  if (typeof window === 'undefined' || !window.speechSynthesis) return false;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return Boolean(pickChineseVoice(voices));
}

export const narrator = new Narrator();

// 首屏设置经轻量门面传入：引擎加载即同步当前值，后续变更实时跟随。
onNarrationSettings((s) => {
  narrator.setEnabled(s.enabled);
  narrator.setStyle(s.style as NarrationStyleId);
});
