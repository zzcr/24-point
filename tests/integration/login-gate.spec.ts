import { expect, test } from '@playwright/test';
test.use({ storageState: { cookies: [], origins: [] } });
test('first entry shows login gate, guest enters and deep link returns', async ({ page }) => {
  await page.goto('/#/games');
  await expect(page.getByRole('button', { name: '游客进入' })).toBeVisible();
  await page.getByRole('radio', { name: '4 年级' }).click();
  await page.getByRole('button', { name: '游客进入' }).click();
  await expect(page).toHaveURL(/#\/games/);
  const raw = await page.evaluate(() => localStorage.getItem('starsprout.account.guest.v1'));
  expect(JSON.parse(raw!).profile.grade).toBe(4);
});
test('signed-in guest continue game click is not swallowed', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starsprout.account.guest.v1', JSON.stringify({ profile: { id: 'guest-local', nickname: '小星芽', grade: 3, createdAt: '', updatedAt: '' }, signedIn: true })));
  await page.goto('/#/games');
  await page.getByRole('button', { name: /开始游戏|继续游戏/ }).first().click();
  await expect(page).toHaveURL(/#\/games\//);
});
