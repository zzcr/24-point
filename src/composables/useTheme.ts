/**
 * 主题运行时：把持久化的设置映射为文档级主题标识。
 *
 * - `data-theme` 驱动 theme.css 中的语义变量切换；
 * - `body.eye-care-mode` 仅作兼容保留，供尚未迁移到语义变量的旧样式使用；
 * - `color-scheme` 让原生控件（滚动条、输入框、弹窗）跟随主题。
 */
import { isLightTheme, type ThemeId } from '@/core/game/theme';

export { isLightTheme, isThemeId, nextToggleTheme, resolveTheme, THEME_IDS, type ThemeId } from '@/core/game/theme';

export interface ThemeOption {
  id: ThemeId;
  label: string;
}

/** 设置弹窗中的主题色板顺序，与 tokens.css 的预览色板一一对应。 */
export const THEME_OPTIONS: readonly ThemeOption[] = [
  { id: 'cosmic', label: '星空深色' },
  { id: 'eye-care', label: '护眼浅色' },
  { id: 'sunset', label: '暖阳' },
  { id: 'mint', label: '薄荷' },
  { id: 'ocean', label: '深海' },
  { id: 'apple', label: '苹果风' },
];

export function applyThemeToDocument(doc: Document, theme: ThemeId): void {
  const eyeCare = isLightTheme(theme);
  doc.documentElement.dataset.theme = theme;
  doc.documentElement.style.colorScheme = eyeCare ? 'light' : 'dark';
  doc.body.classList.toggle('eye-care-mode', eyeCare);
}
