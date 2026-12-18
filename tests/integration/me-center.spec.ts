import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('starsprout.account.guest.v1')) {
      localStorage.setItem(
        'starsprout.account.guest.v1',
        JSON.stringify({
          profile: { id: 'guest-local', nickname: '小星芽', grade: 3, createdAt: '', updatedAt: '' },
          signedIn: true,
        }),
      );
    }
  });
});

test('菜单只留学习模块，顶栏我的直达个人中心', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/');
  await page.locator('.mobile-menu-toggle').click();
  const nav = page.locator('.header-nav-tabs');
  await expect(nav.getByRole('button')).toHaveCount(6);
  await expect(nav.getByRole('button', { name: /档案|注销/ })).toHaveCount(0);
  const headerHeight = await page.locator('.top-header').evaluate((el) => el.getBoundingClientRect().height);
  expect(headerHeight).toBeLessThanOrEqual(170);
  await expect(page.locator('.mobile-only-profile')).toContainText('我的');
  await page.locator('.mobile-only-profile').click();
  await expect(page).toHaveURL(/#\/me$/);
  await expect(page.getByTestId('me-center')).toContainText('个人中心');
  await expect(page.getByTestId('me-center')).toContainText('小星芽');
  await expect(page.locator('.me-entry', { hasText: '学习总览' })).toBeVisible();
  await expect(page.getByRole('button', { name: /家长报告与账号/ })).toBeVisible();
});

test('旧档案深链映射到个人中心对应分区', async ({ page }) => {
  for (const [tab, section, text] of [
    ['overview', 'overview', '学习总览'],
    ['plan', 'plan', '学期计划'],
    ['review', 'review', '收藏与错题'],
    ['history', 'records', '战绩与勋章'],
    ['badges', 'records', '战绩与勋章'],
    ['report', 'parent', '家长与账号'],
  ] as const) {
    await page.goto(`/#/archive?tab=${tab}`);
    await expect(page).toHaveURL(new RegExp(`#/me\\?.*section=${section}`));
    await expect(page.getByTestId('me-center')).toContainText(text);
  }
});
