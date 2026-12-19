import { describe, expect, it, vi } from 'vitest';

class FakeUtterance {
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  voice: unknown = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

describe('narrator 首段无声回归', () => {
  it('prime 在手势内解锁，voices 延迟且首段被取消时重试朗读不丢段', async () => {
    const spoken: FakeUtterance[] = [];
    let voices: Array<{ lang: string; name: string }> = [];
    const listeners = new Set<() => void>();
    const synth = {
      speaking: false,
      pending: false,
      getVoices: () => voices,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      resume: vi.fn(),
      cancel: vi.fn(),
      speak: (utter: FakeUtterance) => {
        spoken.push(utter);
        if (utter.volume === 0) return; // 解锁静音 utterance
        const realCount = spoken.filter((u) => u.volume > 0).length;
        if (realCount === 1) {
          // 模拟 iOS 首段未开念就被系统取消
          setTimeout(() => utter.onerror?.(), 0);
        } else {
          setTimeout(() => {
            utter.onstart?.();
            utter.onend?.();
          }, 0);
        }
      },
    };
    vi.stubGlobal('window', {
      speechSynthesis: synth,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
    });
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    // voices 延迟加载：300ms 后才到
    setTimeout(() => {
      voices = [{ lang: 'zh-CN', name: 'Tingting' }];
      listeners.forEach((fn) => fn());
    }, 300);

    const { narrator } = await import('@/infrastructure/audio/narrator');
    narrator.setEnabled(true);
    narrator.prime(true);
    expect(spoken.some((u) => u.volume === 0)).toBe(true);

    await narrator.speak('第一段讲解，认真听。');
    const real = spoken.filter((u) => u.volume > 0);
    expect(real.length).toBe(2); // 首段失败后同段重试
    expect(real[1]!.text).toContain('第一段讲解');
    vi.unstubAllGlobals();
  });
});
