import { expect, test } from '@playwright/test';

test.describe('scene quiz missions', () => {
  test('mobile 390: 化学实验台倒试剂有反应，选项一屏内', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chemistry');
    await page.getByRole('button', { name: /开始本轮练习/ }).click();
    await expect(page.locator('.scene-mission[data-mission="chemistry"]')).toBeVisible();
    await page.getByRole('button', { name: '把蓝色试剂倒进烧杯' }).click();
    await expect(page.locator('.mission-beaker')).toContainText('已倒入 1 种');
    const m = await page.evaluate(() => {
      const prompt = document.querySelector('.arena-prompt')!.getBoundingClientRect();
      const opts = [...document.querySelectorAll('.arena-option-btn')].map((e) => e.getBoundingClientRect().bottom);
      return { promptTop: prompt.top, lastOpt: Math.max(...opts) };
    });
    expect(m.promptTop).toBeLessThanOrEqual(300);
    expect(m.lastOpt).toBeLessThanOrEqual(844);
    await page.locator('.arena-option-btn').first().click();
    await expect(page.locator('.arena-feedback')).toBeVisible();
  });

  test('mobile 390: 语文对话舞台选句上台，数学点数分组', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chinese');
    await page.getByRole('button', { name: /开始本轮练习/ }).click();
    await expect(page.locator('.mission-dialogue')).toBeVisible();
    const firstOption = await page.locator('.arena-option-btn .option-text').first().innerText();
    await page.locator('.arena-option-btn').first().click();
    await expect(page.locator('.dialogue-bubble.is-mine')).toContainText(firstOption.slice(0, 6));

    await page.goto('/#/subjects/math');
    await expect(page.locator('.scene-mission[data-mission="math"]')).toBeVisible();
    for (let i = 1; i <= 5; i++) {
      await page.getByRole('button', { name: `第 ${i} 颗星` }).click();
    }
    await expect(page.locator('.mission-count .mission-caption')).toContainText('圈成 1 组');
  });
});
