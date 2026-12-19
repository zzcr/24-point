/**
 * 管理后台主题单一源头：色值与儿童端 src/styles/tokens.css 同源色板对齐
 * （space 星空底 / gold 得分金 / sky 目标青 / emerald / purple 强调色）。
 * 改主题只改这里，NConfigProvider themeOverrides 与 CSS 变量都由此生成。
 */
export type ThemeMode = 'dark' | 'light';
export type BrandId = 'gold' | 'cyan' | 'emerald' | 'purple';

export interface BrandPalette {
  label: string;
  primary: string;
  primaryHover: string;
  primaryPressed: string;
  /** 品牌底上的文字色（金/青等亮色底用深色字，保证对比度） */
  onPrimary: string;
}

export const BRANDS: Record<BrandId, BrandPalette> = {
  gold: { label: '星芽金', primary: '#fbbf24', primaryHover: '#fcd34d', primaryPressed: '#f59e0b', onPrimary: '#0b102c' }, // visual-tokens-allow: admin 主题 token 定义处，与主站 gold-400 对齐
  cyan: { label: '星空青', primary: '#38bdf8', primaryHover: '#7dd3fc', primaryPressed: '#0ea5e9', onPrimary: '#0b102c' }, // visual-tokens-allow: admin 主题 token 定义处，与主站 sky-400 对齐
  emerald: { label: '翡翠绿', primary: '#34d399', primaryHover: '#6ee7b7', primaryPressed: '#10b981', onPrimary: '#0b102c' }, // visual-tokens-allow: admin 主题 token 定义处，与主站 emerald-400 对齐
  purple: { label: '星云紫', primary: '#a78bfa', primaryHover: '#c4b5fd', primaryPressed: '#8b5cf6', onPrimary: '#0b102c' }, // visual-tokens-allow: admin 主题 token 定义处，与主站 purple-400 对齐
};

export const BRAND_IDS = Object.keys(BRANDS) as BrandId[];

export interface ModePalette {
  body: string;
  card: string;
  modal: string;
  text: string;
  textSecondary: string;
  border: string;
}

export const MODES: Record<ThemeMode, ModePalette> = {
  dark: {
    body: '#0b102c', // visual-tokens-allow: admin 主题 token 定义处，与主站 space-900 对齐
    card: '#12183f', // visual-tokens-allow: admin 主题 token 定义处，与主站 space-800 对齐
    modal: '#161d4a', // visual-tokens-allow: admin 主题 token 定义处，与主站 space-700 对齐
    text: '#f8fafc', // visual-tokens-allow: admin 主题 token 定义处，与主站 slate-50 对齐
    textSecondary: '#a5c3ff', // visual-tokens-allow: admin 主题 token 定义处，与主站 mist-400 对齐
    border: '#2c3768', // visual-tokens-allow: admin 主题 token 定义处
  },
  light: {
    body: '#fbfcf5', // visual-tokens-allow: admin 主题 token 定义处，与主站 paper-50 对齐
    card: '#ffffff', // visual-tokens-allow: admin 主题 token 定义处
    modal: '#ffffff', // visual-tokens-allow: admin 主题 token 定义处
    text: '#1f2e24', // visual-tokens-allow: admin 主题 token 定义处，与主站 ink-900 对齐
    textSecondary: '#4b5d50', // visual-tokens-allow: admin 主题 token 定义处
    border: '#d8e2d2', // visual-tokens-allow: admin 主题 token 定义处
  },
};

/** 与主站刻度对齐：字号 14 基准、圆角 md 12、触控高 44 */
export const SCALE = {
  fontSize: '14px',
  fontSizeSmall: '13px',
  fontSizeLarge: '15px',
  borderRadius: '12px',
  borderRadiusSmall: '8px',
  heightMedium: '44px',
  heightLarge: '44px',
} as const;
