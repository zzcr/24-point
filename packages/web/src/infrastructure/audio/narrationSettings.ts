/**
 * 朗读设置轻量门面：首屏 gameStore 只写这里，不静态/动态拉朗读引擎
 * （引擎含 ofetch 等体积，且动态导入会让单测进程挂起不退出）。
 * 朗读引擎加载时读当前值并订阅后续变更。
 */
export interface NarrationSettingsState {
  enabled: boolean;
  style: string;
}

let state: NarrationSettingsState = { enabled: true, style: 'teacher' };
const listeners = new Set<(s: NarrationSettingsState) => void>();

export function setNarrationSettings(enabled: boolean, style: string): void {
  state = { enabled, style };
  for (const fn of listeners) fn(state);
}

export function getNarrationSettings(): NarrationSettingsState {
  return state;
}

export function onNarrationSettings(fn: (s: NarrationSettingsState) => void): void {
  listeners.add(fn);
  fn(state);
}
