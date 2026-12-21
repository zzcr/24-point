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

test('菜单含首页与学习模块，顶栏我的直达个人中心', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/');
  await page.locator('.mobile-menu-toggle').click();
  const nav = page.locator('.header-nav-tabs');
  await expect(nav.getByRole('button')).toHaveCount(9);
  await expect(nav.getByRole('button', { name: '首页' })).toBeVisible();
  await expect(nav.getByRole('button', { name: /档案|注销/ })).toHaveCount(0);
  const headerHeight = await page.locator('.top-header').evaluate((el) => el.getBoundingClientRect().height);
  // 菜单展开含首页、7 大学科与益智，3×3 网格，高度预算随之放宽。
  expect(headerHeight).toBeLessThanOrEqual(300);
  await expect(page.locator('.mobile-only-profile')).toHaveAttribute('aria-label', '打开个人中心');
  await expect(page.locator('.mobile-only-profile .profile-chip-name')).toBeHidden();
  await page.locator('.mobile-only-profile').click();
  await expect(page).toHaveURL(/#\/me$/);
  await expect(page.getByTestId('me-center')).toContainText('个人中心');
  await expect(page.getByTestId('me-center')).toContainText('小星芽');
  await expect(page.locator('.me-entry', { hasText: '学习总览' })).toBeVisible();
  await expect(page.getByRole('button', { name: /家长报告与账号/ })).toBeVisible();
  // 在子页展开下拉菜单点击「首页」应回到首页并自动收起菜单
  await page.locator('.mobile-menu-toggle').click();
  await nav.getByRole('button', { name: '首页' }).click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('.top-header')).not.toHaveClass(/mobile-menu-open/);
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

test('编辑资料全站同名，家长区与设置分区齐全', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/me');
  await expect(page.locator('.me-identity')).toContainText('小星芽');
  await page.getByRole('button', { name: '编辑资料' }).click();
  await page.locator('.me-edit input').fill('小队长');
  await page.getByRole('button', { name: '保存资料' }).click();
  await expect(page.locator('.me-identity')).toContainText('小队长');
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: '嗨，小队长' })).toBeVisible();
  await page.goto('/#/me?section=parent');
  await expect(page.getByTestId('parent-report-panel')).toBeVisible();
  await expect(page.getByTestId('account-panel')).toContainText('导出数据');
  await expect(page.getByTestId('account-panel').getByRole('button', { name: '注销' })).toBeVisible();
  await expect(page.getByTestId('account-panel')).toContainText('清空全部数据');
  await page.goto('/#/me?section=settings');
  await expect(page.getByRole('button', { name: '护眼浅色' })).toBeVisible();
  await expect(page.getByRole('button', { name: /朗读/ })).toBeVisible();
  await page.goto('/#/me?section=records');
  await expect(page.getByText('历史训练与比赛记录')).toBeVisible();
  await expect(page.getByText('宇宙勋章墙')).toBeVisible();
  await page.goto('/#/me?section=overview');
  await expect(page.locator('.overview-empty')).toBeVisible();
});
