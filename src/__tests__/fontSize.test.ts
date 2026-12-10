import { describe, expect, it } from 'vitest';
import { applyFontSizeToDocument, FONT_SIZE_OPTIONS } from '@/composables/useFontSize';
import { DEFAULT_FONT_SIZE, FONT_SIZE_IDS, FONT_SIZE_ROOT_PX, isFontSizeId } from '@/core/game/fontSize';

/** vitest 用 node 环境，拿最小的假 document 覆盖 dataset 写入即可。 */
function fakeDocument(): { documentElement: { dataset: Record<string, string>; style: Record<string, string> } } {
  return { documentElement: { dataset: {}, style: {} } };
}

describe('fontSize', () => {
  it('三档 id 固定为 small / medium / large，默认 medium', () => {
    expect(FONT_SIZE_IDS).toEqual(['small', 'medium', 'large']);
    expect(DEFAULT_FONT_SIZE).toBe('medium');
    expect(FONT_SIZE_ROOT_PX).toEqual({ small: 14, medium: 16, large: 18 });
  });

  it('只接受三档 id，其余值一律非法', () => {
    expect(isFontSizeId('small')).toBe(true);
    expect(isFontSizeId('medium')).toBe(true);
    expect(isFontSizeId('large')).toBe(true);
    expect(isFontSizeId('huge')).toBe(false);
    expect(isFontSizeId('')).toBe(false);
    expect(isFontSizeId(16)).toBe(false);
    expect(isFontSizeId(null)).toBe(false);
  });

  it('设置弹窗的三档选项与领域模型一致', () => {
    expect(FONT_SIZE_OPTIONS.map((option) => option.id)).toEqual(['small', 'medium', 'large']);
    expect(FONT_SIZE_OPTIONS.map((option) => option.label)).toEqual(['小', '中', '大']);
  });

  it('applyFontSizeToDocument 只写 data-font-size，不碰内联样式', () => {
    const doc = fakeDocument();
    applyFontSizeToDocument(doc as unknown as Document, 'large');

    expect(doc.documentElement.dataset.fontSize).toBe('large');
    expect(doc.documentElement.style).toEqual({});

    applyFontSizeToDocument(doc as unknown as Document, 'small');
    expect(doc.documentElement.dataset.fontSize).toBe('small');
  });
});
