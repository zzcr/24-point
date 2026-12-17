import { computed } from 'vue';
import { darkTheme, type GlobalThemeOverrides } from 'naive-ui';
import { BRANDS, MODES, SCALE, type BrandId, type ThemeMode } from './tokens';
import { useThemeStore } from '../stores/theme';

export type { BrandId, ThemeMode } from './tokens';
export { BRANDS, BRAND_IDS } from './tokens';

/** 由单一主题源生成 Naive themeOverrides：改 tokens.ts 一处全后台生效 */
export function buildOverrides(mode: ThemeMode, brandId: BrandId): GlobalThemeOverrides {
  const brand = BRANDS[brandId];
  const palette = MODES[mode];
  return {
    common: {
      primaryColor: brand.primary,
      primaryColorHover: brand.primaryHover,
      primaryColorPressed: brand.primaryPressed,
      primaryColorSuppl: brand.primaryHover,
      bodyColor: palette.body,
      cardColor: palette.card,
      modalColor: palette.modal,
      popoverColor: palette.modal,
      tableColor: palette.card,
      textColorBase: palette.text,
      textColor1: palette.text,
      textColor2: palette.textSecondary,
      borderColor: palette.border,
      dividerColor: palette.border,
      fontSize: SCALE.fontSize,
      fontSizeSmall: SCALE.fontSizeSmall,
      fontSizeLarge: SCALE.fontSizeLarge,
      borderRadius: SCALE.borderRadius,
      borderRadiusSmall: SCALE.borderRadiusSmall,
      heightMedium: SCALE.heightMedium,
      heightLarge: SCALE.heightLarge,
    },
    Button: {
      textColorPrimary: brand.onPrimary,
      textColorHoverPrimary: brand.onPrimary,
      textColorPressedPrimary: brand.onPrimary,
      heightMedium: SCALE.heightMedium,
      heightLarge: SCALE.heightLarge,
    },
    Input: { heightMedium: SCALE.heightMedium, heightLarge: SCALE.heightLarge, textColor: palette.text },
    Select: {
      peers: {
        InternalSelection: { heightMedium: SCALE.heightMedium, heightLarge: SCALE.heightLarge, textColor: palette.text },
      },
    },
    DataTable: { thFontWeight: '700', tdTextColor: palette.text, thTextColor: palette.text },
    Card: { textColor: palette.text, titleTextColor: palette.text },
    Form: { labelTextColor: palette.text },
  };
}

/** App shell 用：响应式主题 + overrides，并同步 CSS 变量供自定义样式取色 */
export function useAdminTheme() {
  const store = useThemeStore();
  const naiveTheme = computed(() => (store.mode.value === 'dark' ? darkTheme : null));
  const overrides = computed(() => buildOverrides(store.mode.value, store.brand.value));
  const cssVars = computed<Record<string, string>>(() => {
    const palette = MODES[store.mode.value];
    const brand = BRANDS[store.brand.value];
    return {
      '--admin-bg': palette.body,
      '--admin-surface': palette.card,
      '--admin-text': palette.text,
      '--admin-muted': palette.textSecondary,
      '--admin-accent': brand.primary,
      '--admin-border': palette.border,
    };
  });
  return { naiveTheme, overrides, cssVars };
}
