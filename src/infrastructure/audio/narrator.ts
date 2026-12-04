/**
 * 浏览器中文语音讲解。需要用户先点一次「播放」，后续句子才能连续朗读。
 */
class Narrator {
  private enabled = true;
  private rate = 0.96;
  private resolveCurrent: (() => void) | null = null;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.cancel();
  }

  setRate(rate: number): void {
    this.rate = rate;
  }

  cancel(): void {
    this.resolveCurrent?.();
    this.resolveCurrent = null;
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
  }

  speak(text: string): Promise<void> {
    this.cancel();
    if (!this.enabled || !text.trim()) return Promise.resolve();
    if (typeof window === 'undefined' || !window.speechSynthesis) return Promise.resolve();

    const synth = window.speechSynthesis;
    return new Promise((resolve) => {
      let settled = false;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        if (this.resolveCurrent === finish) this.resolveCurrent = null;
        resolve();
      };
      this.resolveCurrent = finish;

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = this.rate;
      utter.pitch = 1.05;
      const voice = pickChineseVoice(synth.getVoices());
      if (voice) utter.voice = voice;
      utter.onend = finish;
      utter.onerror = finish;
      synth.speak(utter);
      window.setTimeout(finish, Math.min(28000, 1800 + text.length * 320));
    });
  }
}

function pickChineseVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const chinese = voices.filter((voice) => /zh|cmn|chinese/i.test(`${voice.lang} ${voice.name}`));
  if (!chinese.length) return null;
  return (
    chinese.find((voice) => /ting|xiaoxiao|sinji|meijia|female|女/i.test(voice.name)) ??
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
