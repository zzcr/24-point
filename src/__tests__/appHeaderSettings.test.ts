import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const headerSource = readFileSync(new URL('../components/layout/AppHeader.vue', import.meta.url), 'utf8');
const iconSource = readFileSync(new URL('../components/common/ControlIconSvg.vue', import.meta.url), 'utf8');
const focusHeaderSources = [
  '../views/puzzles/PuzzleFocusView.vue',
  '../views/math24/Math24PlayView.vue',
  '../components/quiz/QuizArenaPanel.vue',
].map((file) => ({
  file,
  source: readFileSync(new URL(file, import.meta.url), 'utf8'),
}));

describe('全局顶栏设置入口', () => {
  it('当顶栏提供主题设置时应该只保留系统设置一个入口', () => {
    expect(headerSource).not.toContain('切换护眼模式');
    // 桌面顶栏 1 处 aria-label；移动端设置收进菜单（文字按钮），顶栏只剩品牌/我的/菜单。
    expect(headerSource.match(/aria-label="系统设置"/g)).toHaveLength(1);
    expect(headerSource).toContain('header-utility-row');
  });

  it('当渲染设置图标时应该显示齿轮而不是太阳形光线', () => {
    const settingsBlock = iconSource.match(/<g v-else-if="name === 'settings'">([\s\S]*?)<\/g>/)?.[1] ?? '';

    expect(settingsBlock).toContain('M12.22 2h-.44');
    expect(settingsBlock).not.toContain('M12 3.5v2.2');
  });

  it('当进入子页聚焦顶栏时不应该再提供主题切换快捷按钮', () => {
    for (const { file, source } of focusHeaderSources) {
      expect(source, `${file} 不应再有护眼快捷按钮`).not.toContain('切换护眼模式');
      expect(source, `${file} 不应再调用顶栏主题快捷切换`).not.toContain('toggleEyeCare');
      expect(source, `${file} 不应再导入 nextToggleTheme`).not.toContain('nextToggleTheme');
    }
  });
});
