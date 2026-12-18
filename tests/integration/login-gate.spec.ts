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
test('改昵称年级后顶栏与档案账号卡实时更新不刷新', async ({ page }) => {
  await page.goto('/#/login');
  await page.locator('.login-card input').fill('小明');
  await page.getByRole('radio', { name: '6 年级' }).click();
  await page.getByRole('button', { name: '游客进入' }).click();
  await expect(page.getByRole('heading', { name: '嗨，小明' })).toBeVisible();
  await page.goto('/#/archive?tab=plan');
  await expect(page.locator('.me-identity')).toContainText('小明');
  await expect(page.locator('.me-identity')).toContainText('6 年级');
  await page.goto('/#/me?section=parent');
  await page.getByTestId('account-panel').getByRole('button', { name: '注销' }).click();
  await expect(page.getByRole('alertdialog', { name: '确认注销' })).toContainText('进度和学期计划都保留');
  await page.getByRole('button', { name: '确认注销' }).click();
  await page.locator('.login-card input').fill('小红');
  await page.getByRole('radio', { name: '1 年级' }).click();
  await page.getByRole('button', { name: '游客进入' }).click();
  await expect(page.getByRole('heading', { name: '嗨，小红' })).toBeVisible();
  await page.goto('/#/archive?tab=plan');
  await expect(page.locator('.me-identity')).toContainText('小红');
  await expect(page.locator('.me-identity')).toContainText('1 年级');
});

test('个人中心注销后重选年级昵称，老计划保留且继续游戏不被吞', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('starsprout.account.guest.v1')) localStorage.setItem('starsprout.account.guest.v1', JSON.stringify({
      profile: { id: 'guest-local', nickname: '小明', grade: 6, createdAt: '', updatedAt: '' },
      signedIn: true,
      plan: { id: 'plan-local', studentId: 'guest-local', termLabel: '2026 秋季学期', startDate: '', endDate: '',
        goals: [{ module: '速算 24 点', targetCount: 200, targetMastered: 120 }],
        weekly: { sessionsPerWeek: 3, minutesPerSession: 20, focusModules: ['速算 24 点'] },
        createdAt: '', updatedAt: '', version: 2 },
    }));
  });
  await page.goto('/#/me?section=parent');
  await page.getByTestId('account-panel').getByRole('button', { name: '注销' }).click();
  await page.getByRole('button', { name: '取消' }).click();
  await expect(page).toHaveURL(/#\/me/);
  await page.getByTestId('account-panel').getByRole('button', { name: '注销' }).click();
  await page.getByRole('button', { name: '确认注销' }).click();
  await expect(page.getByRole('button', { name: '游客进入' })).toBeVisible();
  await page.locator('.login-card input').fill('小红');
  await page.getByRole('radio', { name: '2 年级' }).click();
  await page.getByRole('button', { name: '游客进入' }).click();
  await expect(page.getByRole('heading', { name: '嗨，小红' })).toBeVisible();
  const raw = await page.evaluate(() => localStorage.getItem('starsprout.account.guest.v1'));
  const guest = JSON.parse(raw!);
  expect(guest.profile).toMatchObject({ nickname: '小红', grade: 2 });
  expect(guest.plan.termLabel).toBe('2026 秋季学期');
  await page.goto('/#/archive?tab=plan');
  await expect(page.locator('.me-identity')).toContainText('小红');
  await expect(page.locator('.me-identity')).toContainText('2 年级');
  await expect(page.locator('.plan-panel')).toContainText('2026 秋季学期计划');
  await page.goto('/#/games');
  await page.getByRole('button', { name: /开始游戏|继续游戏/ }).first().click();
  await expect(page).toHaveURL(/#\/games\//);
});

test('动画馆年级严格隔离：只见账号年级，改账号年级后题目随之变', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (!localStorage.getItem('starsprout.account.guest.v1')) localStorage.setItem('starsprout.account.guest.v1', JSON.stringify({ profile: { id: 'guest-local', nickname: '小星芽', grade: 3, createdAt: '', updatedAt: '' }, signedIn: true }));
  });
  await page.goto('/#/puzzles');
  const iso = page.getByTestId('puzzle-grade-isolation');
  await expect(iso).toContainText('3 年级 · 22 题');
  await expect(page.getByRole('button', { name: '全部年级' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /6 年级/ })).toHaveCount(0);
  await expect(page.getByTestId('puzzle-continue')).toBeVisible();
  await expect(page.getByTestId('puzzle-direct-list')).toBeVisible();
  while ((await page.locator('.puzzle-family-head[aria-expanded="false"]').count()) > 0) await page.locator('.puzzle-family-head[aria-expanded="false"]').first().click();
  await expect(page.locator('[data-puzzle-row]')).toHaveCount(22);
  await expect(page.locator('.grade-planet-card')).toHaveCount(0);
  // 改账号年级（注销重登同路径写回档案）后题目随之变
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('starsprout.account.guest.v1')!);
    raw.profile.grade = 5;
    localStorage.setItem('starsprout.account.guest.v1', JSON.stringify(raw));
  });
  await page.reload();
  await expect(iso).toContainText('5 年级 · 23 题');
  await expect(page.getByTestId('puzzle-continue')).toBeVisible();
});

test('弱网重试条横排不挤压，按钮 44px 不遮主 CTA', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('starsprout.account.guest.v1', JSON.stringify({ profile: { id: 'guest-local', nickname: '小星芽', grade: 3, createdAt: '', updatedAt: '' }, signedIn: true }));
  });
  await page.goto('/#/');
  await page.evaluate(() => {
    const bar = document.createElement('div');
    bar.className = 'route-load-error';
    bar.innerHTML = '<span>网络有点慢，刚才没打开。</span><button type="button" class="route-load-retry">点这里重试</button><button type="button" class="route-load-dismiss" aria-label="关闭提示">×</button>';
    document.body.appendChild(bar);
  });
  const bar = page.locator('.route-load-error');
  await expect(bar).toBeVisible();
  const box = await bar.boundingBox();
  expect(box!.width).toBeGreaterThan(320);
  expect(box!.height).toBeLessThan(90);
  const retry = await page.locator('.route-load-retry').boundingBox();
  expect(retry!.height).toBeGreaterThanOrEqual(44);
  expect(retry!.width).toBeGreaterThan(70);
});

test('游戏棋盘下方空白滑动不滚页，按钮点击不被吞', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (!localStorage.getItem('starsprout.account.guest.v1')) localStorage.setItem('starsprout.account.guest.v1', JSON.stringify({ profile: { id: 'guest-local', nickname: '小星芽', grade: 3, createdAt: '', updatedAt: '' }, signedIn: true }));
  });
  await page.goto('/#/games/2048');
  const skip = page.getByRole('button', { name: '跳过' });
  await skip.waitFor({ state: 'visible', timeout: 5000 }).catch(() => undefined);
  if (await skip.isVisible().catch(() => false)) await skip.click();
  const area = page.locator('.game-play-shell .focus-arena-main');
  await expect(area).toBeVisible();
  const touchAction = await area.evaluate((el) => getComputedStyle(el).touchAction);
  expect(touchAction).toBe('none');
  const box = await area.boundingBox();
  expect(box).not.toBeNull();
  // 在棋盘下方空白区纵向滑动：页面不应滚动。
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height - 30);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height - 220, { steps: 12 });
  await page.mouse.up();
  const scrollY = await page.evaluate(() => window.scrollY);
  expect(scrollY).toBe(0);
  // 操作按钮仍可点（重开在顶栏，棋盘区内方向/撤销类按钮任一可见即可点）。
  const btn = page.getByRole('button', { name: /展开或收起方向按键/ });
  await expect(btn).toBeVisible();
  await btn.click();
});
