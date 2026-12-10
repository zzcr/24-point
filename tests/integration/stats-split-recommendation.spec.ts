import { expect, test } from '@playwright/test';

/**
 * 第三批第 17 项：首页统计分流 + 跨模块推荐。
 * 星星 → 档案页星系进度（overview），题数 → 历史战绩（history），
 * 勋章 → 勋章墙（badges）；结算页与大厅有“接下来玩什么”推荐卡。
 * 全新档案下各模块游玩数都为 0，推荐固定落在地球课堂。
 */

test('首页三个统计各跳档案页对应 tab', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.portal-today-hero')).toBeVisible();

  // 星星 → 星系进度
  await page.locator('.portal-mini-stat[title="查看星星明细"]').click();
  await expect(page).toHaveURL(/#\/archive\?tab=overview$/);
  await expect(page.locator('.nav-pill.active', { hasText: '星系进度' })).toBeVisible();
  await expect(page.getByText('速算 24 点 · 五大难度星球探索进度')).toBeVisible();

  // 题数 → 历史战绩
  await page.goto('/#/');
  await page.locator('.portal-mini-stat[title="查看最近战绩"]').click();
  await expect(page).toHaveURL(/#\/archive\?tab=history$/);
  await expect(page.locator('.nav-pill.active', { hasText: '战绩' })).toBeVisible();
  await expect(page.getByText('历史训练与比赛记录（最近 30 场）')).toBeVisible();

  // 勋章 → 勋章墙
  await page.goto('/#/');
  await page.locator('.portal-mini-stat[title="查看勋章墙"]').click();
  await expect(page).toHaveURL(/#\/archive\?tab=badges$/);
  await expect(page.locator('.nav-pill.active', { hasText: '勋章' })).toBeVisible();
  await expect(page.getByText('宇宙勋章墙')).toBeVisible();
  await expect(page.locator('.badges-grid')).toBeVisible();
});

test('大厅推荐卡可见，点开进地球课堂', async ({ page }) => {
  await page.goto('/#/math24');
  await expect(page.getByRole('button', { name: /试一题/ }).first()).toBeVisible();
  const card = page.getByTestId('next-module-card');
  await expect(card).toBeVisible();
  await expect(card).toContainText('接下来玩什么');
  await expect(card).toContainText('地球课堂');
  await card.getByRole('button', { name: '去地球课堂看看' }).click();
  await expect(page).toHaveURL(/#\/science$/);
});

test('结算页推荐卡可见，点开进地球课堂', async ({ page }, testInfo) => {
  await page.goto('/#/math24');
  await page.getByRole('button', { name: /试一题.*上手|上手.*试一题/ }).first().click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await page.getByRole('button', { name: '跳过', exact: true }).click();
  await page.getByRole('button', { name: /完成并查看战绩/ }).click();
  await expect(page).toHaveURL(/#\/math24\/summary$/);

  const card = page.getByTestId('next-module-card');
  await expect(card).toBeVisible();
  await expect(card).toContainText('接下来玩什么');
  await expect(card).toContainText('地球课堂');
  await page.waitForTimeout(2500); // 结算庆祝约 1.2 秒播完再截
  await page.screenshot({ path: testInfo.outputPath('summary-next-module.png') });
  await card.getByRole('button', { name: '去地球课堂看看' }).click();
  await expect(page).toHaveURL(/#\/science$/);
});
