import { expect, test } from '@playwright/test';

test.describe('history map', () => {
  test('mobile 390: timeline switching, disclaimer, no overflow', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history');
    await page.getByRole('button', { name: /历史地图/ }).click();
    await expect(page).toHaveURL(/#\/subjects\/history\/map/);
    await expect(page.getByRole('heading', { name: /朝代疆域/ })).toBeVisible();
    await expect(page.getByText(/教学简化示意，不作为精确边界/)).toBeVisible();
    await expect(page.locator('nav[aria-label="朝代时间轴"] .hm-chip')).toHaveCount(10);

    const chip = page.getByRole('button', { name: '唐', exact: false }).first();
    await page.getByRole('button', { name: '隋唐' }).click();
    await expect(page.locator('.hm-detail h2')).toContainText('隋唐');
    await expect(page.locator('.hm-events li')).toHaveCount(3);
    void chip;

    // 详情卡垂直节奏回归（2026-12-25 真机截图：CTA 紧贴最后一个选项）：
    // 区块间距走统一 gap，选项组与橙色 CTA 之间至少 20px
    await expect(page.locator('.hm-quiz-prompt')).toBeVisible();
    const gaps = await page.evaluate(() => {
      const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const options = document.querySelectorAll('.hm-quiz-option');
      const lastOption = options[options.length - 1]!.getBoundingClientRect();
      const firstOption = options[0]!.getBoundingClientRect();
      const secondOption = options[1]!.getBoundingClientRect();
      return {
        titleToStory: rect('.hm-story').top - rect('.hm-detail h2').bottom,
        storyToFacts: rect('.hm-facts').top - rect('.hm-story').bottom,
        eventsToQuiz: rect('.hm-quiz-box').top - rect('.hm-events').bottom,
        optionGap: secondOption.top - firstOption.bottom,
        lastOptionToCta: rect('.hm-quiz').top - lastOption.bottom,
        ctaHeight: rect('.hm-quiz').height,
        optionHeight: firstOption.height,
      };
    });
    expect(gaps.titleToStory).toBeGreaterThanOrEqual(12);
    expect(gaps.titleToStory).toBeLessThanOrEqual(20);
    expect(gaps.storyToFacts).toBeGreaterThanOrEqual(12);
    expect(gaps.storyToFacts).toBeLessThanOrEqual(20);
    expect(gaps.eventsToQuiz).toBeGreaterThanOrEqual(20);
    expect(gaps.optionGap).toBeGreaterThanOrEqual(8);
    expect(gaps.lastOptionToCta).toBeGreaterThanOrEqual(20);
    expect(gaps.ctaHeight).toBeGreaterThanOrEqual(44);
    expect(gaps.optionHeight).toBeGreaterThanOrEqual(44);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    const chipHeight = await page
      .locator('.hm-chip')
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
    expect(chipHeight).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: testInfo.outputPath('history-map-390.png'), fullPage: true });
  });

  test('mobile 390: compare overlay and quiz closed loop', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history/map');
    await expect(page.getByRole('heading', { name: /朝代疆域/ })).toBeVisible();
    await page.getByRole('button', { name: '双朝代对比' }).click();
    await expect(page.locator('.history-map-canvas')).toBeVisible();
    await expect(page.locator('.hm-verdict')).toContainText('疆域');
    await page.getByRole('button', { name: '元', exact: true }).last().click();
    await expect(page.locator('.hm-verdict')).toContainText('元');
    await page.screenshot({ path: testInfo.outputPath('history-map-compare-390.png'), fullPage: true });

    await expect(page.locator('.hm-quiz-prompt')).toBeVisible();
    await page.locator('.hm-quiz-option').first().click();
    await expect(page.locator('.hm-quiz-feedback')).toBeVisible();
    await page.getByRole('button', { name: '换一题' }).click();
    await expect(page.locator('.hm-quiz-feedback')).toHaveCount(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('mobile 390: drag zoom inside map only, page stays unzoomed', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history/map');
    const canvas = page.locator('.history-map-canvas');
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(800);
    expect(await canvas.getAttribute('data-scale')).toBe('1.00');
    await page.getByRole('button', { name: '放大地图' }).click();
    await expect(canvas).toHaveAttribute('data-scale', '1.50');
    const box = await canvas.boundingBox();
    await page.mouse.move(box!.x + 180, box!.y + 120);
    await page.mouse.down();
    await page.mouse.move(box!.x + 110, box!.y + 90, { steps: 8 });
    await page.mouse.up();
    await page.getByRole('button', { name: '复位地图' }).click();
    await expect(canvas).toHaveAttribute('data-scale', '1.00');
    const state = await page.evaluate(() => ({
      scrollX: window.scrollX,
      scale: window.visualViewport?.scale ?? 1,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    expect(state.scrollX).toBe(0);
    expect(state.scale).toBe(1);
    expect(state.overflow).toBeLessThanOrEqual(1);
    await page.getByRole('button', { name: '播放朝代巡游' }).click();
    await expect(page.getByRole('button', { name: '暂停巡游' })).toBeVisible();
    await page.getByRole('button', { name: '暂停巡游' }).click();
  });

  test('fullscreen: timeline and zoom usable, Esc and button exit, view preserved', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history/map');
    const canvas = page.locator('.history-map-canvas');
    await expect(canvas).toBeVisible();
    await page.getByRole('button', { name: '放大地图' }).click();
    await expect(canvas).toHaveAttribute('data-scale', '1.50');

    const fsBtn = page.getByRole('button', { name: '全屏查看历史地图' });
    const fsBtnHeight = await fsBtn.evaluate((el) => el.getBoundingClientRect().height);
    expect(fsBtnHeight).toBeGreaterThanOrEqual(44);
    await fsBtn.click();
    await expect(page.locator('.hm-stage.is-fullscreen')).toBeVisible();
    const exitBtn = page.getByRole('button', { name: /退出全屏/ });
    await expect(exitBtn).toBeVisible();
    expect(await exitBtn.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    // 全屏内画布明显变高，时间轴可点选，缩放保留
    const fsBox = await canvas.boundingBox();
    expect(fsBox!.height).toBeGreaterThanOrEqual(500);
    await page.getByRole('button', { name: '隋唐' }).click();
    await expect(page.locator('.hm-detail h2')).toContainText('隋唐');
    await expect(canvas).toHaveAttribute('data-scale', '1.50');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath('history-map-fullscreen-390.png') });

    // Esc 退出，缩放位置保留
    await page.keyboard.press('Escape');
    await expect(page.locator('.hm-stage.is-fullscreen')).toHaveCount(0);
    await expect(canvas).toHaveAttribute('data-scale', '1.50');

    // 再次进入，按钮退出
    await page.getByRole('button', { name: '全屏查看历史地图' }).click();
    await expect(page.locator('.hm-stage.is-fullscreen')).toBeVisible();
    await page.getByRole('button', { name: /退出全屏/ }).click();
    await expect(page.locator('.hm-stage.is-fullscreen')).toHaveCount(0);
    await expect(canvas).toHaveAttribute('data-scale', '1.50');
  });

  test('fullscreen: landscape phone and desktop adapt', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/#/subjects/history/map');
    await page.getByRole('button', { name: '全屏查看历史地图' }).click();
    await expect(page.locator('.hm-stage.is-fullscreen')).toBeVisible();
    const canvas = page.locator('.history-map-canvas');
    const box = await canvas.boundingBox();
    expect(box!.height).toBeLessThanOrEqual(390);
    expect(box!.width).toBeGreaterThan(600);
    await page.screenshot({ path: testInfo.outputPath('history-map-fullscreen-landscape.png') });
    await page.keyboard.press('Escape');
    await expect(page.locator('.hm-stage.is-fullscreen')).toHaveCount(0);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: '全屏查看历史地图' }).click();
    await expect(page.locator('.hm-stage.is-fullscreen')).toBeVisible();
    await expect(page.getByRole('button', { name: '隋唐' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('history-map-fullscreen-desktop.png') });
    await page.getByRole('button', { name: /退出全屏/ }).click();
    await expect(page.locator('.hm-stage.is-fullscreen')).toHaveCount(0);
  });

  test('mobile 390: world civilizations tab', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history/map');
    await page.getByRole('tab', { name: '世界文明' }).click();
    await expect(page.getByRole('button', { name: '古埃及' })).toBeVisible();
    await page.getByRole('button', { name: '罗马帝国' }).click();
    await expect(page.locator('.hm-detail h2')).toContainText('罗马帝国');
    await expect(page.locator('.history-map-canvas')).toBeVisible();
    await page.getByRole('button', { name: '放大地图' }).click();
    await expect(page.locator('.history-map-canvas')).toHaveAttribute('data-scale', '1.50');
    await expect(page.getByText(/教学简化示意/)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath('history-map-world-390.png'), fullPage: true });
  });
});
