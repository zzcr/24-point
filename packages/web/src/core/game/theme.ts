/**
 * 主题领域模型：主题 ID、明暗归一与兼容推导。
 *
 * 该文件不依赖 Vue / DOM，供设置归一化、文档主题应用与 Canvas 特效共同复用。
 */
export const THEME_IDS = ['cosmic', 'eye-care', 'sunset', 'mint', 'ocean', 'apple'] as const;

export type ThemeId = (typeof THEME_IDS)[number];

const LIGHT_THEME_IDS: ReadonlySet<ThemeId> = new Set<ThemeId>(['eye-care', 'sunset', 'mint', 'apple']);

/** 浅色主题需要关闭星空闪烁、降低光晕，Canvas 与原生控件据此同步。 */
export function isLightTheme(theme: ThemeId): boolean {
  return LIGHT_THEME_IDS.has(theme);
}

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

/** 兼容旧存档：只有 eyeCareMode 布尔值时推导出主题。 */
export function resolveTheme(eyeCareMode: boolean): ThemeId {
  return eyeCareMode ? 'eye-care' : 'cosmic';
}

/** 在「深色 / 浅色」之间切换时使用；完整主题列表只在设置弹窗中选择。 */
export function nextToggleTheme(current: ThemeId): ThemeId {
  return isLightTheme(current) ? 'cosmic' : 'eye-care';
}
