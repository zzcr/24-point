import { expect, test, type Page } from '@playwright/test';

/**
 * 第一批第 4 项：慢速与减弱动效。
 * - 讲解速度三档可选：正常 / 稍慢（1.3 倍时长）/ 慢放 0.5x（2 倍时长），
 *   舞台离散过渡时长随 --puzzle-pace 同步拉长；
 * - 减弱动效下舞台状态变化保留 150ms 淡入（外壳动画 + 元素 opacity 过渡），
 *   不再瞬时跳变；
 * - 播放中切换档位行为一致：当前步按新档重演，不跳步、不停播。
 */

type SettingsPatch = Record<string, unknown>;

async function patchSettings(page: Page, patch: SettingsPatch): Promise<void> {
  await page.goto('/#/');
  await expect(page.locator('.portal-today-hero')).toBeVisible();
  await page.evaluate(async (fields) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('star24_cosmos_db', 4);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('settings', 'readwrite');
        const store = tx.objectStore('settings');
        const get = store.get('default');
        get.onsuccess = () => {
          const record = (get.result ?? { id: 'default' }) as Record<string, unknown>;
          Object.assign(record, fields);
          store.put(record);
        };
        get.onerror = () => reject(get.error);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }, patch);
  await page.reload();
  await expect(page.locator('.portal-today-hero')).toBeVisible();
}

async function openQueueProblem(page: Page): Promise<void> {
  await page.goto('/#/puzzles/g1-queue-fb');
  await expect(page.getByRole('heading', { name: '前面 3 人，后面 4 人' })).toBeVisible();
  await page.getByRole('button', { name: /一步步看/ }).click();
  await expect(page.locator('.mini-step-tag')).toContainText('1/');
}

test('三档速度循环切换，舞台过渡时长随 pace 拉长', async ({ page }) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await openQueueProblem(page);

  const shell = page.locator('.puzzle-stage-shell');
  await expect(shell).toHaveAttribute('data-speed', 'normal');
  await expect(shell).toHaveAttribute('data-reduced-fade', 'false');

  await page.getByRole('button', { name: '更多设置' }).click();
  const toggle = page.locator('[data-speed-toggle]');
  await expect(toggle).toContainText('正常');
  await expect(toggle).toHaveAttribute('data-speed', 'normal');

  await toggle.click();
  await expect(toggle).toContainText('稍慢');
  await expect(toggle).toHaveAttribute('data-speed', 'slower');
  await expect(shell).toHaveAttribute('data-speed', 'slower');

  await toggle.click();
  await expect(toggle).toContainText('慢放');
  await expect(toggle).toHaveAttribute('data-speed', 'slowest');
  await expect(shell).toHaveAttribute('data-speed', 'slowest');

  // 慢放档 pace=2：舞台过渡随 pace 拉长（注意力信号过渡 240ms → 480ms，
  // 它覆盖 queue-person 自身的 160ms），关键变换在 0.5x 下看得清；
  // 外壳 CSS 变量同步为 2。
  const slowest = await page.evaluate(() => {
    const shellEl = document.querySelector('.puzzle-stage-shell') as HTMLElement;
    const person = document.querySelector('.queue-person') as HTMLElement;
    return {
      pace: shellEl.style.getPropertyValue('--puzzle-pace').trim(),
      transitionDuration: getComputedStyle(person).transitionDuration,
    };
  });
  expect(slowest.pace).toBe('2');
  expect(slowest.transitionDuration).toContain('0.48s');

  await toggle.click();
  await expect(toggle).toContainText('正常');
  await expect(shell).toHaveAttribute('data-speed', 'normal');
  const normalDuration = await page.evaluate(() => {
    const person = document.querySelector('.queue-person') as HTMLElement;
    return getComputedStyle(person).transitionDuration;
  });
  expect(normalDuration).toContain('0.24s');
});

test('减弱动效下舞台保留 150ms 淡入，步进时重新触发', async ({ page }) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: true });
  await openQueueProblem(page);

  const shell = page.locator('.puzzle-stage-shell');
  await expect(shell).toHaveAttribute('data-reduced-fade', 'true');

  const fade = await page.evaluate(() => {
    const shellEl = document.querySelector('.puzzle-stage-shell') as HTMLElement;
    const person = document.querySelector('.queue-person') as HTMLElement;
    const shellStyle = getComputedStyle(shellEl);
    const personStyle = getComputedStyle(person);
    return {
      animationName: shellStyle.animationName,
      animationDuration: shellStyle.animationDuration,
      transitionProperty: personStyle.transitionProperty,
      transitionDuration: personStyle.transitionDuration,
    };
  });
  // 外壳淡入 150ms（不是全局减弱动效压掉的 0.01ms，也不是旧的 20ms 瞬跳）。
  expect(fade.animationName).toMatch(/^puzzle-stage-fade-[ab]$/);
  expect(fade.animationDuration).toBe('0.15s');
  // 离散元素只过渡 opacity，150ms。
  expect(fade.transitionProperty).toBe('opacity');
  expect(fade.transitionDuration).toBe('0.15s');

  // 步进到第 2 步：淡入重新触发一次（动画 startTime 刷新），时长仍 150ms。
  await page.getByRole('button', { name: /跳到第 2 步/ }).click();
  await expect(page.locator('.mini-step-tag')).toContainText('2/');
  await expect(shell).toHaveAttribute('data-reduced-fade', 'true');
  // 淡入只有 150ms，播完后动画即消失；步进后能等到一个刚启动的淡入动画，
  // 即证明重新触发（旧动画的 startTime 早已远离当前时刻）。
  await page.waitForFunction(() => {
    const shellEl = document.querySelector('.puzzle-stage-shell') as HTMLElement | null;
    const animation = shellEl?.getAnimations()[0];
    return animation != null && animation.startTime != null && performance.now() - Number(animation.startTime) < 500;
  });
  const second = await page.evaluate(() => {
    const shellEl = document.querySelector('.puzzle-stage-shell') as HTMLElement;
    const style = getComputedStyle(shellEl);
    return { name: style.animationName, duration: style.animationDuration };
  });
  expect(second.name).toMatch(/^puzzle-stage-fade-[ab]$/);
  expect(second.duration).toBe('0.15s');
});

test('播放中切换速度档不跳步不停播，暂停后仍停在当前步', async ({ page }) => {
  test.setTimeout(60_000);
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await page.goto('/#/puzzles/g1-queue-fb');
  await expect(page.getByRole('heading', { name: '前面 3 人，后面 4 人' })).toBeVisible();
  await page.getByRole('button', { name: /开始分步引导/ }).click();
  await expect(page.locator('.mini-step-tag')).toContainText('1/');
  await expect(page.getByRole('button', { name: /暂停/ })).toBeVisible();

  await page.getByRole('button', { name: '更多设置' }).click();
  const toggle = page.locator('[data-speed-toggle]');
  await toggle.click();
  await expect(toggle).toContainText('稍慢');
  await toggle.click();
  await expect(toggle).toContainText('慢放');

  // 当前步按慢放档重演：仍在第 1 步、仍在播放，没有跳步或停播。
  await expect(page.locator('.mini-step-tag')).toContainText('1/');
  await expect(page.getByRole('button', { name: /暂停/ })).toBeVisible();
  await expect(page.locator('.puzzle-stage-shell')).toHaveAttribute('data-speed', 'slowest');

  // 先收起「更多设置」气泡，再点击底栏暂停按钮。
  await page.keyboard.press('Escape');
  await expect(toggle).toBeHidden();

  await page.getByRole('button', { name: /暂停/ }).click();
  await expect(page.getByRole('button', { name: /播放讲解/ })).toBeVisible();
  await expect(page.locator('.mini-step-tag')).toContainText('1/');
});
