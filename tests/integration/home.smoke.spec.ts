import { expect, test } from '@playwright/test';

test('home renders and opens a learning module', async ({ page }) => {
  await page.goto('/#/');

  await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible();
  await page.getByRole('button', { name: '速算 24 点' }).click();

  await expect(page).toHaveURL(/#\/math24/);
  await expect(page.getByRole('heading', { name: '选择难度星球 · 点击即刻出征' })).toBeVisible();
});
