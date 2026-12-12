import { expect, test } from '@playwright/test';

test.describe('science guided routes and atlas', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('world: first-visit guide once, route advances, atlas lights and persists', async ({ page }) => {
    await page.goto('/#/world');
    const panel = page.getByTestId('explore-panel-world');
    await panel.scrollIntoViewIfNeeded();
    await expect(panel.getByTestId('explore-guide')).toBeVisible();
    await expect(panel.locator('[data-mascot-mood="welcome"]')).toBeVisible();
    await expect(panel.getByTestId('stamp-status')).toContainText('今天还没盖章');
    await expect(panel.getByTestId('route-station')).toContainText('世界最高峰');

    await panel.getByTestId('route-next').click();
    await expect(panel.getByTestId('route-station')).toContainText('世界屋脊');

    await panel.scrollIntoViewIfNeeded();
    await panel.getByTestId('guide-dismiss').click();
    await expect(panel.getByTestId('explore-guide')).toHaveCount(0);

    // 点亮一个未探索地标（撒哈拉），刷新后仍点亮、路线进度与引导状态保留。
    await panel.locator('[data-target="sahara"]').click();
    await page.reload();
    const panel2 = page.getByTestId('explore-panel-world');
    await panel2.scrollIntoViewIfNeeded();
    await expect(panel2.getByTestId('explore-guide')).toHaveCount(0);
    await expect(panel2.getByTestId('route-station')).toContainText('世界屋脊');
    await expect(panel2.locator('[data-target="sahara"]')).toContainText('撒哈拉沙漠');
    await expect(panel2).toContainText('图鉴点亮');
    // 探索后今日章已盖、首次点亮徽章解锁，刷新保留。
    await expect(panel2.getByTestId('stamp-status')).toContainText('今天的章盖好啦');
    await expect(panel2.locator('[data-badge="first-light"]')).toContainText('首次点亮');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('cosmos: dice jumps to an unexplored body and lights it', async ({ page }) => {
    await page.goto('/#/cosmos');
    const panel = page.getByTestId('explore-panel-cosmos');
    await panel.scrollIntoViewIfNeeded();
    await panel.getByTestId('guide-dismiss').click();
    await expect(panel).toContainText('图鉴点亮 0/9');
    await panel.getByTestId('explore-dice').click();
    await panel.scrollIntoViewIfNeeded();
    await expect(panel).toContainText('图鉴点亮 1/9');
  });

  test('earth: route station selects the city and lights the atlas', async ({ page }) => {
    await page.goto('/#/science');
    const panel = page.getByTestId('explore-panel-earth');
    await panel.scrollIntoViewIfNeeded();
    await expect(panel.getByTestId('route-station')).toContainText('热带三亚');
    await panel.getByTestId('route-go').click();
    await panel.scrollIntoViewIfNeeded();
    await expect(panel.locator('[data-target="sanya"]')).toContainText('三亚');
    await expect(panel).toContainText('图鉴点亮 1/8');
  });
});
