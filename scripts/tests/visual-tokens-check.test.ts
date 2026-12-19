import { describe, expect, it } from 'vitest';
import {
  checkAddedLine,
  findStyleViolations,
  isCheckedFile,
  parseUnifiedZeroDiff,
  styleRanges,
} from '../check-visual-tokens.mjs';

const vueSource = `<template>
  <div :style="{ color: body.color }">x</div>
</template>

<style scoped>
.sheet {
  color: var(--text-primary);
  background: #fff;
  font-size: 0.8rem;
}
</style>
`;

describe('check-visual-tokens', () => {
  it('只检查 packages/web/src 下的 .vue/.css，token 定义文件与包外文件不查', () => {
    expect(isCheckedFile('packages/web/src/views/archive/ArchiveView.vue')).toBe(true);
    expect(isCheckedFile('packages/web/src/styles/components.css')).toBe(true);
    expect(isCheckedFile('packages/web/src/styles/tokens.css')).toBe(false);
    expect(isCheckedFile('packages/web/src/styles/theme.css')).toBe(false);
    expect(isCheckedFile('packages/web/src/stores/useMath24Store.ts')).toBe(false);
    expect(isCheckedFile('packages/admin/src/App.vue')).toBe(false);
  });

  it('定位 .vue 的 <style> 块行号区间', () => {
    expect(styleRanges(vueSource)).toEqual([[5, 11]]);
  });

  it('标记 style 块内的硬编码色值与字号', () => {
    const ranges = styleRanges(vueSource);
    expect(checkAddedLine('src/a.vue', 8, '  background: #fff;', ranges)).toHaveLength(1);
    expect(checkAddedLine('src/a.vue', 9, '  font-size: 0.8rem;', ranges)).toHaveLength(1);
    expect(checkAddedLine('src/a.vue', 9, '  font-size: 12px;', ranges)).toHaveLength(1);
    expect(checkAddedLine('src/a.vue', 8, '  background: rgba(255, 255, 255, 0.08);', ranges)).toHaveLength(1);
  });

  it('放行 token 写法', () => {
    const ranges = styleRanges(vueSource);
    expect(checkAddedLine('src/a.vue', 7, '  color: var(--text-primary);', ranges)).toEqual([]);
    expect(checkAddedLine('src/a.vue', 7, '  background: var(--accent-gold-soft);', ranges)).toEqual([]);
    expect(
      checkAddedLine(
        'src/a.vue',
        7,
        '  background: color-mix(in srgb, var(--ss-color-gold-400) 20%, transparent);',
        ranges,
      ),
    ).toEqual([]);
    expect(checkAddedLine('src/a.vue', 9, '  font-size: var(--ss-font-size-sm);', ranges)).toEqual([]);
  });

  it('不查模板里的数据驱动颜色，但查内联 style 的色值字面量', () => {
    const ranges = styleRanges(vueSource);
    expect(checkAddedLine('src/a.vue', 2, '  <div :style="{ color: body.color }">x</div>', ranges)).toEqual([]);
    expect(checkAddedLine('src/a.vue', 2, '  <div style="color: #fff">x</div>', ranges)).toHaveLength(1);
  });

  it('标记刻度外间距字面量，放行 token 与发丝档', () => {
    const ranges = styleRanges(vueSource);
    expect(checkAddedLine('src/a.css', 1, '  padding: 10px 14px;', ranges)).toHaveLength(1);
    expect(checkAddedLine('src/a.css', 1, '  gap: 6px;', ranges)).toHaveLength(1);
    expect(checkAddedLine('src/a.css', 1, '  padding: var(--ss-space-2) var(--ss-inset-card);', ranges)).toEqual([]);
    expect(checkAddedLine('src/a.css', 1, '  margin-top: 2px;', ranges)).toEqual([]);
    expect(
      checkAddedLine(
        'src/a.css',
        1,
        '  padding-bottom: calc(var(--ss-space-2) + env(safe-area-inset-bottom, 0px));',
        ranges,
      ),
    ).toEqual([]);
    expect(checkAddedLine('src/a.vue', 2, '  <div style="padding: 6px 10px">x</div>', ranges)).toHaveLength(1);
  });

  it('含 visual-tokens-allow 注释的行豁免', () => {
    const ranges = styleRanges(vueSource);
    expect(
      checkAddedLine('src/a.vue', 8, '  background: #fff; /* visual-tokens-allow: 第三方组件覆盖 */', ranges),
    ).toEqual([]);
  });

  it('findStyleViolations 只汇总新增行', () => {
    const added = [
      { file: 'packages/web/src/a.vue', lineNo: 8, text: '  background: #fff;' },
      { file: 'packages/web/src/a.vue', lineNo: 7, text: '  color: var(--text-primary);' },
      { file: 'packages/web/src/styles/tokens.css', lineNo: 3, text: '  --ss-color-white: #ffffff;' },
    ];
    expect(findStyleViolations(added, { 'packages/web/src/a.vue': vueSource })).toHaveLength(1);
  });

  it('解析 unified=0 的 diff，行号按新增后文件计', () => {
    const diff = [
      'diff --git a/src/a.vue b/src/a.vue',
      '--- a/src/a.vue',
      '+++ b/src/a.vue',
      '@@ -7,0 +8,2 @@',
      '+  background: #fff;',
      '+  font-size: 12px;',
      '@@ -20,0 +23,1 @@',
      '+  color: var(--text-primary);',
    ].join('\n');
    expect(parseUnifiedZeroDiff(diff)).toEqual([
      { file: 'src/a.vue', lineNo: 8, text: '  background: #fff;' },
      { file: 'src/a.vue', lineNo: 9, text: '  font-size: 12px;' },
      { file: 'src/a.vue', lineNo: 23, text: '  color: var(--text-primary);' },
    ]);
  });
});
