/**
 * 字号运行时：把持久化的字号档位映射为文档级标识。
 *
 * - `data-font-size` 驱动 tokens.css 中的根字号与 --ss-font-size-* token 切换；
 * - 只写 dataset，不直接改内联样式，字号数值全部由 CSS 规则决定。
 */
import { FONT_SIZE_IDS, type FontSizeId } from '@/core/game/fontSize';

export { DEFAULT_FONT_SIZE, FONT_SIZE_ROOT_PX, isFontSizeId, FONT_SIZE_IDS, type FontSizeId } from '@/core/game/fontSize';

export interface FontSizeOption {
  id: FontSizeId;
  label: string;
  hint: string;
}

/** 设置弹窗中的字号选项顺序，与 tokens.css 的三档规则一一对应。 */
export const FONT_SIZE_OPTIONS: readonly FontSizeOption[] = [
  { id: 'small', label: '小', hint: '紧凑省空间' },
  { id: 'medium', label: '中', hint: '默认大小' },
  { id: 'large', label: '大', hint: '更大更清晰' },
];

export function isFontSizeOptionId(value: unknown): value is FontSizeId {
  return typeof value === 'string' && (FONT_SIZE_IDS as readonly string[]).includes(value);
}

export function applyFontSizeToDocument(doc: Document, fontSize: FontSizeId): void {
  doc.documentElement.dataset.fontSize = fontSize;
}
