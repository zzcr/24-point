import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPraiseVoice, praiseVoiceParams, type PraiseVoiceSynth } from '@/infrastructure/audio/praiseVoice';

function fakeSynth() {
  const spoken: { text: string; rate: number; pitch: number; lang: string }[] = [];
  let cancels = 0;
  const synth: PraiseVoiceSynth = {
    speak: (utter) => {
      spoken.push({ text: utter.text, rate: utter.rate, pitch: utter.pitch, lang: utter.lang });
    },
    cancel: () => {
      cancels += 1;
    },
    getVoices: () => [{ lang: 'zh-CN', name: 'Tingting' } as SpeechSynthesisVoice],
  };
  const createUtterance = (text: string) =>
    ({ text, lang: '', rate: 1, pitch: 1, volume: 1, voice: null }) as unknown as SpeechSynthesisUtterance;
  return { synth, createUtterance, spoken, cancels: () => cancels };
}

describe('称赞语音', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('语速音调随等级上升且在方案区间内', () => {
    expect(praiseVoiceParams(2)).toEqual({ rate: 1.08, pitch: 1.15 });
    expect(praiseVoiceParams(3)).toEqual({ rate: 1.12, pitch: 1.2 });
    expect(praiseVoiceParams(4)).toEqual({ rate: 1.15, pitch: 1.25 });
  });

  it('只播 L2+，延迟 120ms 避让音效', () => {
    const fake = fakeSynth();
    const voice = createPraiseVoice({ getSynth: () => fake.synth, createUtterance: fake.createUtterance });
    voice.speak('星光一闪', 1);
    vi.advanceTimersByTime(500);
    expect(fake.spoken).toHaveLength(0);
    voice.speak('星星连成线', 2);
    vi.advanceTimersByTime(119);
    expect(fake.spoken).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(fake.spoken).toEqual([{ text: '星星连成线', rate: 1.08, pitch: 1.15, lang: 'zh-CN' }]);
  });

  it('新句打断旧句不排队', () => {
    const fake = fakeSynth();
    const voice = createPraiseVoice({ getSynth: () => fake.synth, createUtterance: fake.createUtterance });
    voice.speak('闪闪发光', 2);
    vi.advanceTimersByTime(60);
    voice.speak('星河大爆发', 3);
    vi.advanceTimersByTime(500);
    expect(fake.spoken.map((item) => item.text)).toEqual(['星河大爆发']);
    expect(fake.cancels()).toBeGreaterThanOrEqual(2);
  });

  it('cancel 清掉待播句并停当前语音', () => {
    const fake = fakeSynth();
    const voice = createPraiseVoice({ getSynth: () => fake.synth, createUtterance: fake.createUtterance });
    voice.speak('星辰大海', 4);
    voice.cancel();
    vi.advanceTimersByTime(500);
    expect(fake.spoken).toHaveLength(0);
    expect(fake.cancels()).toBeGreaterThanOrEqual(2);
  });

  it('试听立即播样本句（iOS 手势解锁）', () => {
    const fake = fakeSynth();
    const voice = createPraiseVoice({ getSynth: () => fake.synth, createUtterance: fake.createUtterance });
    voice.preview();
    expect(fake.spoken.map((item) => item.text)).toEqual(['星星连成线']);
  });

  it('TTS 不可用静默降级不抛错', () => {
    const voice = createPraiseVoice({ getSynth: () => null });
    expect(() => {
      voice.speak('星星连成线', 2);
      voice.preview();
      voice.cancel();
      vi.advanceTimersByTime(500);
    }).not.toThrow();
  });
});
