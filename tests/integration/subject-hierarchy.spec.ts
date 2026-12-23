import { expect, test } from '@playwright/test';

test.describe('subject hierarchy & grade flow', () => {
  test('desktop 1280: grade switch, 7 subjects, geography grouping, and chemistry quiz', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/');

    // 首页展示 7 大学科 + 独立课间益智专区
    const subjectTiles = page.locator('.portal-launcher-grid .portal-tile');
    await expect(subjectTiles).toHaveCount(7);
    await expect(page.locator('.portal-arcade-section')).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: testInfo.outputPath('desktop-home-subjects.png'), fullPage: true });

    // 切换为初一（7年级）
    await page.locator('.portal-grade-badge').click();
    await page.getByRole('radio', { name: '初一' }).click();
    await expect(page.locator('.portal-grade-badge')).toContainText('初一');

    // 进入地理学科大厅，确认地球课堂/世界之最/宇宙科普归属地理
    await page.locator('.portal-launcher-grid .portal-tile', { hasText: '地理' }).click();
    await expect(page).toHaveURL(/#\/subjects\/geography/);
    await expect(page.getByRole('button', { name: /地球课堂/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /世界之最/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /宇宙科普/ })).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: testInfo.outputPath('desktop-subject-geography.png'), fullPage: true });

    // 进入化学学科，启动初中段交互答题
    await page.getByRole('button', { name: '化学' }).first().click();
    await expect(page).toHaveURL(/#\/subjects\/chemistry/);
    await expect(page.getByRole('heading', { name: '化学', exact: true })).toBeVisible();
    await page.getByRole('button', { name: /开始本轮练习/ }).click();
    await expect(page.locator('.arena-prompt')).toBeVisible();
    await page.locator('.arena-option-btn').first().click();
    await expect(page.locator('.arena-feedback')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('desktop-subject-chemistry-quiz.png'), fullPage: true });
  });

  test('mobile 390: no horizontal overflow on home and subject hub', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/');
    await expect(page.locator('.portal-launcher-grid .portal-tile')).toHaveCount(7);
    const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(homeOverflow).toBeLessThanOrEqual(1);
    await page.waitForTimeout(600);
    await page.screenshot({ path: testInfo.outputPath('mobile-390-home.png'), fullPage: true });

    await page.locator('.portal-launcher-grid .portal-tile', { hasText: '地理' }).click();
    await expect(page).toHaveURL(/#\/subjects\/geography/);
    const subOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(subOverflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath('mobile-390-geography.png'), fullPage: true });
  });

  test('mobile 390: subject skeleton hero, segmented, topics, grade drawer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chemistry');
    await expect(page.locator('.topic-row').first()).toBeVisible();
    const m = await page.evaluate(() => {
      const hero = document.querySelector('.subject-hero')!.getBoundingClientRect();
      const cta = document.querySelector('.quiz-start-btn')!.getBoundingClientRect();
      const seg = [...document.querySelectorAll('.segmented')].map((e) => e.getBoundingClientRect().height);
      return { heroH: hero.height, ctaTop: cta.top, seg, overflow: document.documentElement.scrollWidth - window.innerWidth };
    });
    expect(m.heroH).toBeLessThanOrEqual(180);
    expect(m.ctaTop).toBeLessThanOrEqual(480);
    expect(m.seg.every((h) => h <= 52)).toBe(true);
    expect(m.overflow).toBeLessThanOrEqual(1);
    await expect(page.locator('.question-preview-list')).toHaveCount(0);
    await page.locator('.subject-grade-pill').click();
    await expect(page.locator('.grade-drawer')).toBeVisible();
    await page.locator('.grade-drawer .grade-chip', { hasText: '5年级' }).click();
    await expect(page.locator('.subject-grade-pill')).toContainText('5年级');
  });

  test('mobile 390: quiz field one-screen options, refresh restore, exit confirm', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chemistry');
    await page.getByRole('button', { name: /开始本轮练习/ }).click();
    await expect(page.locator('.arena-progress-track')).toBeVisible();
    const m = await page.evaluate(() => {
      const prompt = document.querySelector('.arena-prompt')!.getBoundingClientRect();
      const opts = [...document.querySelectorAll('.arena-option-btn')].map((e) => e.getBoundingClientRect().bottom);
      return { promptTop: prompt.top, lastOpt: Math.max(...opts) };
    });
    expect(m.promptTop).toBeLessThanOrEqual(300);
    expect(m.lastOpt).toBeLessThanOrEqual(844);
    const promptText = await page.locator('.arena-prompt').innerText();
    await page.locator('.arena-option-btn').first().click();
    await expect(page.locator('.arena-feedback')).toBeVisible();
    await page.reload();
    await expect(page.locator('.arena-prompt')).toHaveText(promptText);
    await expect(page.locator('.arena-feedback')).toBeVisible();
    await page.getByRole('button', { name: '退出', exact: true }).click();
    await page.getByRole('button', { name: '保存并退出' }).click();
    await expect(page.getByRole('button', { name: /继续本轮练习/ })).toBeVisible();
  });

  test('mobile 390: summary stars, wrong list, retry wrong only, progress saved', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chemistry');
    await page.getByRole('button', { name: /开始本轮练习/ }).click();
    for (let i = 0; i < 8; i++) {
      await page.locator('.arena-option-btn').first().click();
      await page.locator('.arena-next-btn').click();
      await page.waitForTimeout(120);
    }
    await expect(page.locator('.summary-stars')).toBeVisible();
    await expect(page.locator('.summary-stat')).toContainText('共完成');
    const saved = await page.evaluate(() => localStorage.getItem('starsprout.subjects.progress.v1'));
    expect(saved).toContain('chemistry');
    const wrongCount = await page.locator('.summary-wrong-item').count();
    if (wrongCount > 0) {
      await page.getByRole('button', { name: '只重练错题' }).click();
      await expect(page.locator('.arena-progress')).toContainText(`/ ${wrongCount} 题`);
    }
  });

  test('mobile 390: chemistry next button is fixed at bottom and does not cover explanation', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chemistry');
    await page.getByRole('button', { name: /开始本轮练习/ }).click();
    await expect(page.locator('.arena-prompt')).toBeVisible();
    await page.locator('.arena-option-btn').first().click();
    const nextBtn = page.locator('.arena-next-btn');
    await expect(nextBtn).toBeVisible();

    const dock = await page.evaluate(() => {
      const btn = document.querySelector('.arena-next-btn')!.getBoundingClientRect();
      return { bottomGap: window.innerHeight - btn.bottom, height: btn.height, top: btn.top };
    });
    // 悬浮贴底（safe-area 内距量级）、触控高度 ≥44、不用滚动即可见
    expect(dock.bottomGap).toBeLessThanOrEqual(24);
    expect(dock.height).toBeGreaterThanOrEqual(44);
    expect(dock.top).toBeLessThan(844);

    // 滚动到底：解析完整可见，不被悬浮条遮住
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const overlap = await page.evaluate(() => {
      const explain = document.querySelector('.feedback-explanation')!.getBoundingClientRect();
      const dockEl = document.querySelector('.arena-next-dock')!.getBoundingClientRect();
      return explain.bottom - dockEl.top;
    });
    expect(overlap).toBeLessThanOrEqual(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    // 全局 toast 必须抬到悬浮底栏上方，不压住「下一题」按钮（提示不遮操作区域）
    const toastGap = await page.evaluate(async () => {
      const toast = document.createElement('div');
      toast.className = 'toast-float';
      toast.textContent = '已收藏';
      document.body.appendChild(toast);
      // 等入场动画（slideUpFade 200ms）结束再量落位
      await new Promise((resolve) => setTimeout(resolve, 350));
      const toastRect = toast.getBoundingClientRect();
      const dockRect = document.querySelector('.arena-next-dock')!.getBoundingClientRect();
      const pointerEvents = getComputedStyle(toast).pointerEvents;
      toast.remove();
      return { gap: dockRect.top - toastRect.bottom, pointerEvents };
    });
    expect(toastGap.gap).toBeGreaterThanOrEqual(8);
    expect(toastGap.pointerEvents).toBe('none');

    // 点悬浮下一题真能进下一题
    await nextBtn.click();
    await expect(page.locator('.arena-progress')).toContainText('2');
  });
});
