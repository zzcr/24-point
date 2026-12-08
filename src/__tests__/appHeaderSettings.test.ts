import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const headerSource = readFileSync(new URL('../components/layout/AppHeader.vue', import.meta.url), 'utf8');
const iconSource = readFileSync(new URL('../components/common/ControlIconSvg.vue', import.meta.url), 'utf8');

describe('全局顶栏设置入口', () => {
  it('当顶栏提供主题设置时应该只保留系统设置一个入口', () => {
    expect(headerSource).not.toContain('切换护眼模式');
    expect(headerSource.match(/aria-label="系统设置"/g)).toHaveLength(2);
  });

  it('当渲染设置图标时应该显示齿轮而不是太阳形光线', () => {
    const settingsBlock = iconSource.match(/<g v-else-if="name === 'settings'">([\s\S]*?)<\/g>/)?.[1] ?? '';

    expect(settingsBlock).toContain('M12.22 2h-.44');
    expect(settingsBlock).not.toContain('M12 3.5v2.2');
  });
});
