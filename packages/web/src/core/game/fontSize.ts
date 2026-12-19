/**
 * 字号档位领域模型：小 / 中 / 大三档，供设置归一化、文档字号应用共同复用。
 *
 * 该文件不依赖 Vue / DOM。
 * - 小档：根字号 14px，字号 token 按 0.875 缩放（下限 12px）；
 * - 中档：根字号 16px（与浏览器默认一致），token 取默认值；
 * - 大档：根字号 18px，字号 token 按 1.125 缩放。
 * 档位只影响字号（rem 与 --ss-font-size-* token），不改布局尺寸与 IndexedDB 结构。
 */
export const FONT_SIZE_IDS = ['small', 'medium', 'large'] as const;

export type FontSizeId = (typeof FONT_SIZE_IDS)[number];

/** 默认中档：与改动前的渲染一致，老存档缺失字段时补这个值。 */
export const DEFAULT_FONT_SIZE: FontSizeId = 'medium';

/** 各档对应的根字号（px），写在 html[data-font-size] 的 CSS 规则里。 */
export const FONT_SIZE_ROOT_PX: Record<FontSizeId, number> = {
  small: 14,
  medium: 16,
  large: 18,
};

export function isFontSizeId(value: unknown): value is FontSizeId {
  return typeof value === 'string' && (FONT_SIZE_IDS as readonly string[]).includes(value);
}
