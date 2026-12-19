import { describe, expect, it } from 'vitest';
import {
  NARRATION_NEURAL_VOICES,
  NARRATION_PREVIEW_LINE,
  narrationAudioKey,
  resolveManifestAudioUrl,
  type NarrationAudioManifest,
} from '@/core/game/narrationAudio';
import {
  getNarrationStyle,
  isNarrationStyleId,
  prepareNarrationSegments,
  prepareNarrationText,
} from '@/core/game/narrationStyle';
import { pickChineseVoice } from '@/infrastructure/audio/narrator';

describe('narrationStyle', () => {
  it('当风格 id 合法时应该返回可明显区分的语速与音调', () => {
    expect(isNarrationStyleId('lively')).toBe(true);
    expect(isNarrationStyleId('robot')).toBe(false);

    const teacher = getNarrationStyle('teacher');
    const lively = getNarrationStyle('lively');
    const soft = getNarrationStyle('soft');
    const steady = getNarrationStyle('steady');

    expect(lively.rate - soft.rate).toBeGreaterThanOrEqual(0.28);
    expect(lively.pitch - soft.pitch).toBeGreaterThanOrEqual(0.25);
    expect(lively.pitch - teacher.pitch).toBeGreaterThanOrEqual(0.2);
    expect(teacher.pitch - steady.pitch).toBeGreaterThanOrEqual(0.15);
    expect(soft.pauseMs - lively.pauseMs).toBeGreaterThanOrEqual(180);
    expect(soft.volume).toBeLessThan(teacher.volume);
    expect(lively.chunkMode).toBe('short');
    expect(soft.chunkMode).toBe('long');
  });

  it('当讲解文本含符号与标点时应该口语化并分句', () => {
    const chunks = prepareNarrationText('大仓库 = 小仓库 × 4。多出 4 - 1 = 3 份，等于 72 吨！');

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.join('')).toContain('乘');
    expect(chunks.join('')).toContain('等于');
    expect(chunks.join('')).toContain('减');
  });

  it('当使用不同语气风格时讲解文本塑造结果应该不同', () => {
    const source = '先看小仓库。再看大仓库是四倍。';
    const teacher = prepareNarrationText(source, 'teacher');
    const lively = prepareNarrationText(source, 'lively');
    const soft = prepareNarrationText(source, 'soft');

    expect(lively.join('')).not.toBe(teacher.join(''));
    expect(soft.join('')).not.toBe(teacher.join(''));
    expect(lively.length).toBeGreaterThanOrEqual(teacher.length);
    expect(soft.some((chunk) => /呢|哦|呀/.test(chunk))).toBe(true);
    expect(lively.some((chunk) => /！|啦|哟/.test(chunk))).toBe(true);
  });

  it('当本机有多条中文音色时不同风格应该尽量选不同声音', () => {
    const voices = [
      { lang: 'zh-CN', name: 'Microsoft Kangkang' },
      { lang: 'zh-CN', name: 'Microsoft Xiaoxiao' },
      { lang: 'zh-CN', name: 'Microsoft Yunxia' },
      { lang: 'zh-CN', name: 'Microsoft Yaoyao' },
      { lang: 'en-US', name: 'Samantha' },
    ] as SpeechSynthesisVoice[];

    const teacher = pickChineseVoice(voices, getNarrationStyle('teacher').voicePick);
    const lively = pickChineseVoice(voices, getNarrationStyle('lively').voicePick);
    const soft = pickChineseVoice(voices, getNarrationStyle('soft').voicePick);
    const steady = pickChineseVoice(voices, getNarrationStyle('steady').voicePick);

    expect(teacher?.name).toBe('Microsoft Xiaoxiao');
    expect(lively?.name).toBe('Microsoft Yunxia');
    expect(soft?.name).toBe('Microsoft Yaoyao');
    expect(steady?.name).toBe('Microsoft Kangkang');
  });

  it('应该按中文逗号自然断句，并按标点类型区分气口停顿与语调起伏', () => {
    const segments = prepareNarrationSegments(
      '我们先看小仓库，再看大仓库是它的四倍。想想看为什么多出三份？因为一减就清楚了。',
      'teacher',
    );

    expect(segments.length).toBeGreaterThanOrEqual(4);
    const clause = segments.find((item) => item.breakKind === 'clause');
    const sentence = segments.find((item) => item.breakKind === 'sentence');
    const question = segments.find((item) => item.breakKind === 'question');

    expect(clause).toBeDefined();
    expect(sentence).toBeDefined();
    expect(question).toBeDefined();
    expect(clause!.pauseAfterMs).toBeLessThan(sentence!.pauseAfterMs);
    expect(question!.pauseAfterMs).toBeGreaterThan(sentence!.pauseAfterMs);
    expect(question!.pitchOffset).toBeGreaterThan(sentence!.pitchOffset);
    expect(segments.at(-1)!.pauseAfterMs).toBe(0);
  });

  it('应该正确读出百分数且不重复堆叠句尾语气词', () => {
    const percent = prepareNarrationText('增长了 50%，厉害吧！', 'soft').join('');
    expect(percent).toContain('百分之 50');
    expect(percent).not.toContain('吧哦');
    expect(percent).not.toContain('吧呢');
  });

  it('当同时存在神经语音与传统桌面语音时应该优先选择神经语音', () => {
    const voices = [
      { lang: 'zh-CN', name: 'Microsoft Huihui Desktop - Chinese (Simplified)' },
      { lang: 'zh-CN', name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)' },
      { lang: 'zh-CN', name: 'Microsoft Kangkang Desktop - Chinese (Simplified)' },
      { lang: 'zh-CN', name: 'Microsoft Yunxi Online (Natural) - Chinese (Mainland)' },
    ] as SpeechSynthesisVoice[];

    expect(pickChineseVoice(voices, getNarrationStyle('teacher').voicePick)?.name).toContain('Xiaoxiao Online');
    expect(pickChineseVoice(voices, getNarrationStyle('steady').voicePick)?.name).toContain('Yunxi Online');
  });

  it('应该为神经语音生成稳定哈希键并从静态清单解析出音频路径', () => {
    const keyA = narrationAudioKey(NARRATION_PREVIEW_LINE, 'teacher');
    const keyB = narrationAudioKey(`  ${NARRATION_PREVIEW_LINE.replace(/\s+/g, '   ')} `, 'teacher');
    const keyLively = narrationAudioKey(NARRATION_PREVIEW_LINE, 'lively');

    expect(keyA).toBe(keyB);
    expect(keyA).not.toBe(keyLively);
    expect(keyA).toMatch(/^teacher\/[0-9a-f]{16}$/);

    const manifest: NarrationAudioManifest = {
      version: 1,
      provider: 'cosyvoice',
      format: 'mp3',
      entries: {
        [keyA]: `${keyA}.mp3`,
      },
    };

    expect(resolveManifestAudioUrl(manifest, NARRATION_PREVIEW_LINE, 'teacher', '/')).toBe(
      `/audio/narration/${keyA}.mp3`,
    );
    expect(resolveManifestAudioUrl(manifest, NARRATION_PREVIEW_LINE, 'soft', '/')).toBeNull();

    for (const style of ['teacher', 'lively', 'soft', 'steady'] as const) {
      expect(NARRATION_NEURAL_VOICES[style].edgeVoice).toContain('zh-CN-');
      expect(NARRATION_NEURAL_VOICES[style].promptHint.length).toBeGreaterThan(6);
    }
  });
});
