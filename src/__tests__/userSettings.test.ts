import { describe, expect, it } from 'vitest';
import { createDefaultSettings, normalizeUserSettings } from '@/core/game/defaults';

describe('normalizeUserSettings', () => {
  it('fills a missing record with the cosmic defaults', () => {
    expect(normalizeUserSettings(null)).toEqual(createDefaultSettings());
  });

  it('derives the theme from the legacy eye-care flag', () => {
    const settings = normalizeUserSettings({ eyeCareMode: true });

    expect(settings.themeId).toBe('eye-care');
    expect(settings.eyeCareMode).toBe(true);
  });

  it('keeps the stored theme id and syncs the legacy flag', () => {
    const sunset = normalizeUserSettings({ themeId: 'sunset' });
    const ocean = normalizeUserSettings({ themeId: 'ocean' });

    expect(sunset.themeId).toBe('sunset');
    expect(sunset.eyeCareMode).toBe(true);
    expect(ocean.themeId).toBe('ocean');
    expect(ocean.eyeCareMode).toBe(false);
  });

  it('falls back to a valid theme when the stored value is unknown', () => {
    const settings = normalizeUserSettings({ themeId: 'neon' as never, eyeCareMode: false });

    expect(settings.themeId).toBe('cosmic');
    expect(settings.eyeCareMode).toBe(false);
  });

  it('preserves unrelated preferences', () => {
    const settings = normalizeUserSettings({
      soundEnabled: false,
      reducedMotion: true,
      showPokerLabels: true,
      autoAdvance: true,
      themeId: 'mint',
      narrationStyle: 'soft',
    });

    expect(settings).toMatchObject({
      soundEnabled: false,
      reducedMotion: true,
      showPokerLabels: true,
      autoAdvance: true,
      themeId: 'mint',
      eyeCareMode: true,
      narrationStyle: 'soft',
    });
  });

  it('新手引导标志默认 false，旧存档自动补齐', () => {
    expect(normalizeUserSettings(null).hasSeenMath24Guide).toBe(false);
    expect(normalizeUserSettings({}).hasSeenMath24Guide).toBe(false);
  });

  it('新手引导标志为 true 时保留，非法值回退到 false', () => {
    expect(normalizeUserSettings({ hasSeenMath24Guide: true }).hasSeenMath24Guide).toBe(true);
    expect(normalizeUserSettings({ hasSeenMath24Guide: 'yes' as never }).hasSeenMath24Guide).toBe(false);
    expect(normalizeUserSettings({ hasSeenMath24Guide: 1 as never }).hasSeenMath24Guide).toBe(false);
  });

  it('字号档位默认中档，旧存档自动补齐', () => {
    expect(normalizeUserSettings(null).fontSize).toBe('medium');
    expect(normalizeUserSettings({}).fontSize).toBe('medium');
  });

  it('字号档位为 small / large 时保留，非法值回退到中档', () => {
    expect(normalizeUserSettings({ fontSize: 'small' }).fontSize).toBe('small');
    expect(normalizeUserSettings({ fontSize: 'large' }).fontSize).toBe('large');
    expect(normalizeUserSettings({ fontSize: 'huge' as never }).fontSize).toBe('medium');
    expect(normalizeUserSettings({ fontSize: 18 as never }).fontSize).toBe('medium');
  });

  it('讲解语音默认开，老存档缺字段时归一化为 true', () => {
    expect(createDefaultSettings().narrationEnabled).toBe(true);
    expect(normalizeUserSettings(null).narrationEnabled).toBe(true);
    expect(normalizeUserSettings({}).narrationEnabled).toBe(true);
  });

  it('讲解语音显式关闭时保留，非法值回退到默认开', () => {
    expect(normalizeUserSettings({ narrationEnabled: false }).narrationEnabled).toBe(false);
    expect(normalizeUserSettings({ narrationEnabled: true }).narrationEnabled).toBe(true);
    expect(normalizeUserSettings({ narrationEnabled: 'off' as never }).narrationEnabled).toBe(true);
    expect(normalizeUserSettings({ narrationEnabled: 0 as never }).narrationEnabled).toBe(true);
  });

  it('讲解语音与全局音效解绑：关一个不影响另一个', () => {
    const soundOff = normalizeUserSettings({ soundEnabled: false });
    expect(soundOff.soundEnabled).toBe(false);
    expect(soundOff.narrationEnabled).toBe(true);

    const narrationOff = normalizeUserSettings({ narrationEnabled: false });
    expect(narrationOff.narrationEnabled).toBe(false);
    expect(narrationOff.soundEnabled).toBe(true);

    const bothOff = normalizeUserSettings({ soundEnabled: false, narrationEnabled: false });
    expect(bothOff.soundEnabled).toBe(false);
    expect(bothOff.narrationEnabled).toBe(false);
  });

  it('当讲解语气缺失或非法时应该回退到亲切老师', () => {
    expect(normalizeUserSettings(null).narrationStyle).toBe('teacher');
    expect(normalizeUserSettings({ narrationStyle: 'robot' as never }).narrationStyle).toBe('teacher');
    expect(normalizeUserSettings({ narrationStyle: 'lively' }).narrationStyle).toBe('lively');
  });

  it('星块下落影子默认关，老存档缺字段归一化为 false，显式开保留', () => {
    expect(createDefaultSettings().fallingGhostEnabled).toBe(false);
    expect(normalizeUserSettings(null).fallingGhostEnabled).toBe(false);
    expect(normalizeUserSettings({}).fallingGhostEnabled).toBe(false);
    expect(normalizeUserSettings({ fallingGhostEnabled: true }).fallingGhostEnabled).toBe(true);
    expect(normalizeUserSettings({ fallingGhostEnabled: 'on' as never }).fallingGhostEnabled).toBe(false);
  });

  it('消消乐称赞语音默认关，老存档缺字段归一化为 false，显式开保留', () => {
    expect(createDefaultSettings().match3PraiseVoiceEnabled).toBe(false);
    expect(normalizeUserSettings(null).match3PraiseVoiceEnabled).toBe(false);
    expect(normalizeUserSettings({}).match3PraiseVoiceEnabled).toBe(false);
    expect(normalizeUserSettings({ match3PraiseVoiceEnabled: true }).match3PraiseVoiceEnabled).toBe(true);
    expect(normalizeUserSettings({ match3PraiseVoiceEnabled: 'on' as never }).match3PraiseVoiceEnabled).toBe(false);
  });
});
