import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'starsprout.account.guest.v1',
      JSON.stringify({
        profile: { id: 'guest-local', nickname: '小星芽', grade: 3, createdAt: '', updatedAt: '' },
        signedIn: true,
      }),
    );
  });
});

test('390 首屏：第一题顶部 ≤460、搜索槽整宽、完整题 ≥3、按钮 ≤45、无内嵌滚动', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/puzzles');
  await expect(page.locator('[data-puzzle-row]').first()).toBeVisible();
  const metrics = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-puzzle-row]')];
    const first = rows[0]?.getBoundingClientRect();
    const searchRect = document.querySelector('.puzzle-search')?.getBoundingClientRect();
    return {
      firstTop: first?.top ?? 9999,
      searchWidth: searchRect?.width ?? 0,
      fullyVisible: rows.filter((row) => {
        const rect = row.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= window.innerHeight;
      }).length,
      rowHeight: first?.height ?? 0,
      buttons: document.querySelectorAll('button').length,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      innerScrollers: [...document.querySelectorAll('.puzzle-lab *')].filter((el) => {
        const style = getComputedStyle(el);
        return (style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight;
      }).length,
    };
  });
  // 按 Apple HIG 规范：无框大标题 + 12px 分组留白 + 整宽搜索槽 + 一体化分段控件，首屏仍完整可见 ≥3 道题。
  expect(metrics.firstTop).toBeLessThanOrEqual(460);
  expect(metrics.searchWidth).toBeGreaterThanOrEqual(300);
  expect(metrics.fullyVisible).toBeGreaterThanOrEqual(3);
  expect(metrics.rowHeight).toBeGreaterThanOrEqual(64);
  expect(metrics.rowHeight).toBeLessThanOrEqual(72);
  expect(metrics.buttons).toBeLessThanOrEqual(45);
  expect(metrics.scrollWidth).toBe(metrics.innerWidth);
  expect(metrics.innerScrollers).toBe(0);
});

test('搜索鸡兔直达、状态筛选计数、无结果可清除', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/puzzles');
  await page.locator('[data-puzzle-search]').fill('鸡兔');
  await expect(page.locator('.puzzle-hit-count')).toContainText('找到');
  const count = await page.locator('[data-puzzle-row]').count();
  expect(count).toBeGreaterThan(0);
  await expect(page.locator('[data-puzzle-row]').first()).toContainText('鸡兔');
  await page.locator('[data-puzzle-search]').fill('不存在的题目xyz');
  await expect(page.locator('.puzzle-empty')).toBeVisible();
  await page.getByRole('button', { name: '清除搜索与筛选' }).click();
  await expect(page.locator('[data-puzzle-row]').first()).toBeVisible();
  await page.getByRole('button', { name: '已掌握 0' }).click();
  await expect(page.locator('.puzzle-empty')).toBeVisible();
});

test('375 继续卡加至少 2 道完整题', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/#/puzzles');
  await expect(page.getByTestId('puzzle-continue')).toBeVisible();
  const fullyVisible = await page.evaluate(
    () =>
      [...document.querySelectorAll('[data-puzzle-row]')].filter((row) => {
        const rect = row.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= window.innerHeight;
      }).length,
  );
  expect(fullyVisible).toBeGreaterThanOrEqual(2);
});

test('树形层级：专题可折叠展开，搜索自动展开命中专题', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/puzzles');
  await expect(page.locator('[data-puzzle-row]').first()).toBeVisible();
  // 三级节点齐全：大类 > 专题 > 题目
  expect(await page.locator('[data-tree-level="1"]').count()).toBeGreaterThan(0);
  const topicHead = page.locator('[data-tree-level="2"]').first();
  await expect(topicHead).toBeVisible();
  await expect(topicHead).toContainText('专题');
  await expect(topicHead).toContainText('已听');
  const topic = await topicHead.getAttribute('data-topic');
  const rowsBefore = await page.locator('[data-puzzle-row]').count();
  // 折叠专题后该专题题目隐藏，再展开恢复
  await topicHead.click();
  await expect(topicHead).toHaveAttribute('aria-expanded', 'false');
  expect(await page.locator('[data-puzzle-row]').count()).toBeLessThan(rowsBefore);
  await topicHead.click();
  await expect(topicHead).toHaveAttribute('aria-expanded', 'true');
  expect(await page.locator('[data-puzzle-row]').count()).toBe(rowsBefore);
  // 折叠后搜索命中自动展开
  await topicHead.click();
  await page.locator('[data-puzzle-search]').fill(topic ?? '');
  await expect(page.locator('[data-puzzle-row]').first()).toBeVisible();
  await expect(page.locator(`[data-topic="${topic}"]`)).toHaveAttribute('aria-expanded', 'true');
});
