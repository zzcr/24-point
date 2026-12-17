import { ref, watch } from 'vue';
import { BRAND_IDS, type BrandId, type ThemeMode } from '../theme/tokens';

/** 主题偏好持久化 key（登记见 skills/architecture localStorage 清单） */
export const ADMIN_THEME_KEY = 'starsprout.admin.theme.v1';

interface ThemePreference {
  mode: ThemeMode;
  brand: BrandId;
}

function loadPreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(ADMIN_THEME_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemePreference>;
      return {
        mode: parsed.mode === 'light' ? 'light' : 'dark',
        brand: BRAND_IDS.includes(parsed.brand as BrandId) ? (parsed.brand as BrandId) : 'gold',
      };
    }
  } catch {
    /* 存储不可用静默降级默认主题 */
  }
  return { mode: 'dark', brand: 'gold' };
}

const initial = loadPreference();
const mode = ref<ThemeMode>(initial.mode);
const brand = ref<BrandId>(initial.brand);

watch([mode, brand], () => {
  try {
    localStorage.setItem(ADMIN_THEME_KEY, JSON.stringify({ mode: mode.value, brand: brand.value }));
  } catch {
    /* 忽略写入失败 */
  }
});

/** 单例主题状态：组件只读 mode/brand，切换走 toggleMode/setBrand */
export function useThemeStore() {
  return {
    mode,
    brand,
    toggleMode() {
      mode.value = mode.value === 'dark' ? 'light' : 'dark';
    },
    setBrand(next: BrandId) {
      brand.value = next;
    },
  };
}
