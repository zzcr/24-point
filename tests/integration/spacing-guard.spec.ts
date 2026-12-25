import { expect, test, type Page } from '@playwright/test';

/**
 * 全局间距回归守卫（2026-12-25 全站巡检后确立）：
 * 关键页可点元素纵向最近邻 gap 必须 ≥8px，防 CTA/选项紧贴类问题复发。
 * 白名单：分段控件（苹果底槽 2px 设计）、顶栏图标组（有意分组）。
 * 量测为裁切感知：元素盒先与滚动/裁切祖先及视口求交，滚动区内被裁掉的
 * 部分不算可见热区；只比较同一固定层（fixed 祖先相同）的元素，
 * 浮层与背景页的跨层邻接不算间距问题。
 */
async function tightPairs(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const clipRect = (el: Element) => {
      const r = el.getBoundingClientRect();
      let top = r.top;
      let bottom = r.bottom;
      let left = r.left;
      let right = r.right;
      let node: Element | null = el.parentElement;
      while (node && node !== document.body) {
        const s = getComputedStyle(node);
        if (/(auto|scroll|hidden|clip)/.test(s.overflowY + s.overflowX)) {
          const nr = node.getBoundingClientRect();
          top = Math.max(top, nr.top);
          bottom = Math.min(bottom, nr.bottom);
          left = Math.max(left, nr.left);
          right = Math.min(right, nr.right);
        }
        node = node.parentElement;
      }
      return { top, bottom, left, right, w: right - left, h: bottom - top };
    };
    const fixedRoot = (el: Element): Element => {
      let node: Element | null = el;
      while (node && node !== document.body) {
        if (getComputedStyle(node).position === 'fixed') return node;
        node = node.parentElement;
      }
      return document.body;
    };
    const els = [...document.querySelectorAll('button, a[href], [role="button"], input, select')]
      .filter((el) => {
        if (el.closest('.segmented, header, .app-header, .toast-float, .back-to-top')) return false;
        const s = getComputedStyle(el);
        if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) <= 0.05) return false;
        const r = clipRect(el);
        return r.w >= 20 && r.h >= 20;
      })
      .map((el) => ({
        el,
        root: fixedRoot(el),
        text: (el.getAttribute('aria-label') || el.textContent || '')
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 24),
        ...clipRect(el),
      }));
    const bad: string[] = [];
    for (const a of els) {
      let nearest: (typeof els)[number] | null = null;
      let nearestGap = Infinity;
      for (const b of els) {
        if (a === b || a.root !== b.root) continue;
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const gap = b.top - a.bottom;
        const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        if (gap >= -1 && gap < nearestGap && xOverlap > Math.min(a.w, b.w) * 0.5) {
          nearest = b;
          nearestGap = gap;
        }
      }
      if (nearest && nearestGap < 7.5) {
        bad.push(`${a.text} -> ${nearest.text} gap=${Math.round(nearestGap * 10) / 10}`);
      }
    }
    return bad;
  });
}

test.describe('spacing guard', () => {
  test('mobile 390: key pages clickable vertical gap >= 8', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // 学科答题 + 结算
    await page.goto('/#/subjects/chemistry');
    await page.getByRole('button', { name: /开始本轮练习|继续本轮练习/ }).click();
    await expect(page.locator('.arena-option-btn').first()).toBeVisible();
    expect(await tightPairs(page), 'chemistry quiz').toEqual([]);
    for (let i = 0; i < 8; i++) {
      await page.locator('.arena-option-btn').first().click();
      await page.locator('.arena-next-btn').click();
      await page.waitForTimeout(120);
    }
    await expect(page.locator('.summary-stars')).toBeVisible();
    expect(await tightPairs(page), 'chemistry summary').toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('spacing-summary-390.png') });

    // 生活小剧场 / 历史地图 / 动画馆 / 游戏馆 / 世界之最 / 地球课堂
    const routes: Array<[string, string]> = [
      ['life', '/#/subjects/chinese/life'],
      ['history-map', '/#/subjects/history/map'],
      ['puzzles', '/#/puzzles'],
      ['games', '/#/games'],
      ['world', '/#/world'],
      ['science', '/#/science'],
    ];
    for (const [name, path] of routes) {
      await page.goto(path);
      await page.waitForTimeout(900);
      expect(await tightPairs(page), name).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`spacing-${name}-390.png`) });
    }
  });
});
