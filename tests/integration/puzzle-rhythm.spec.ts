import { expect, test, type Page } from '@playwright/test';

/**
 * 第一批第 1 项：讲解节奏三改。
 * - 讲解语音关闭时，每步停留 = max(画面时长, 阅读时长)，阅读时长 = 去空白码点数 × 250ms（最低 3s）；
 * - 每步播完进下一步前停顿 1.2s（减弱动效 0.6s）；
 * - 讲解语音 narrationEnabled 与全局音效 soundEnabled 解绑（IndexedDB 仍为 v4，仅字段加法）。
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

async function readSettings(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('star24_cosmos_db', 4);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      return await new Promise<Record<string, unknown>>((resolve, reject) => {
        const tx = db.transaction('settings', 'readonly');
        const get = tx.objectStore('settings').get('default');
        get.onsuccess = () => resolve((get.result ?? {}) as Record<string, unknown>);
        get.onerror = () => reject(get.error);
      });
    } finally {
      db.close();
    }
  });
}

/** 当前步字幕正文（去掉步骤标签），用于按规范公式算阅读时长。 */
async function captionSay(page: Page): Promise<string> {
  return page.evaluate(() => {
    const caption = document.querySelector('.mini-dock-caption');
    if (!caption) return '';
    const clone = caption.cloneNode(true) as HTMLElement;
    clone.querySelector('.mini-step-tag')?.remove();
    return (clone.textContent ?? '').trim();
  });
}

function readingMsOf(say: string): number {
  return Math.max(3000, [...say.replace(/\s/gu, '')].length * 250);
}

/** 开始引导并量出从点击到进入第 2 步的耗时。 */
async function measureFirstStepAdvanceMs(page: Page): Promise<{ elapsedMs: number; readingMs: number }> {
  const tag = page.locator('.mini-step-tag');
  const startedAt = Date.now();
  await page.getByRole('button', { name: /开始分步引导/ }).click();
  await expect(tag).toContainText('1/');
  const readingMs = readingMsOf(await captionSay(page));
  await expect(tag).toContainText('2/', { timeout: readingMs + 15_000 });
  return { elapsedMs: Date.now() - startedAt, readingMs };
}

test('讲解语音关闭时按阅读时长停留，步间再停顿 1.2s', async ({ page }) => {
  test.setTimeout(60_000);
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await page.goto('/#/puzzles/g1-queue-fb');
  await expect(page.getByRole('heading', { name: '前面 3 人，后面 4 人' })).toBeVisible();

  const { elapsedMs, readingMs } = await measureFirstStepAdvanceMs(page);

  // 旧行为画面 600ms 就进下一步；现在必须读完字幕（readingMs）再停顿约 1.2s。
  // 下界留 300ms 计时余量，仍能区分“无步间停顿”（约 readingMs 就走）。
  expect(elapsedMs).toBeGreaterThanOrEqual(readingMs + 900);
  expect(elapsedMs).toBeLessThanOrEqual(readingMs + 1200 + 5000);
});

test('减弱动效时步间停顿缩短为 0.6s', async ({ page }) => {
  test.setTimeout(60_000);
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: true });
  await page.goto('/#/puzzles/g1-queue-fb');
  await expect(page.getByRole('heading', { name: '前面 3 人，后面 4 人' })).toBeVisible();

  const { elapsedMs, readingMs } = await measureFirstStepAdvanceMs(page);

  // 仍有停顿（> 阅读时长），但明显短于普通模式的 1.2s（精确 600ms 由单测锁定）。
  expect(elapsedMs).toBeGreaterThanOrEqual(readingMs + 350);
  expect(elapsedMs).toBeLessThanOrEqual(readingMs + 600 + 5000);
});

test('暂停与跳转后不残留定时器，不会误进下一步', async ({ page }) => {
  test.setTimeout(60_000);
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await page.goto('/#/puzzles/g1-queue-fb');
  await page.getByRole('button', { name: /开始分步引导/ }).click();

  const tag = page.locator('.mini-step-tag');
  await expect(tag).toContainText('1/');
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: /暂停/ }).click();
  await page.waitForTimeout(2500);
  await expect(tag).toContainText('1/');

  // 跳到第 3 步后同样不能被旧定时器推进。
  await page.locator('.mini-step-dot').nth(2).click();
  await expect(tag).toContainText('3/');
  await page.waitForTimeout(2500);
  await expect(tag).toContainText('3/');
});

test('讲解语音开关与全局音效解绑且各自持久化', async ({ page }, testInfo) => {
  await patchSettings(page, { narrationEnabled: true, soundEnabled: true, reducedMotion: false });
  await page.goto('/#/puzzles/g1-queue-fb');
  await page.getByRole('button', { name: '一步步看' }).click();
  await page.getByRole('button', { name: '更多设置' }).click();

  const narrationToggle = page.locator('[data-narration-toggle]');
  await expect(narrationToggle).toContainText('讲解语音开');
  await expect(narrationToggle).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: testInfo.outputPath('narration-toggle-on.png') });
  // 先收起「更多设置」气泡，再操作顶栏「系统设置」
  await page.keyboard.press('Escape');
  await expect(narrationToggle).toBeHidden();

  // 关全局音效（经顶栏系统设置弹窗）：讲解语音保持开，落盘互不影响。
  const toggleSoundInSettings = async () => {
    await page.getByRole('button', { name: '系统设置' }).click();
    const dialog = page.getByRole('dialog', { name: '系统设置' });
    await expect(dialog).toBeVisible();
    await dialog.locator('.toggle-row').nth(1).getByRole('button').click();
    await dialog.getByRole('button', { name: '关闭', exact: true }).click();
    await expect(dialog).toBeHidden();
  };
  await toggleSoundInSettings();
  await expect.poll(async () => (await readSettings(page)).soundEnabled).toBe(false);
  await page.getByRole('button', { name: '更多设置' }).click();
  await expect(narrationToggle).toContainText('讲解语音开');
  expect((await readSettings(page)).narrationEnabled).toBe(true);
  await page.keyboard.press('Escape');
  await expect(narrationToggle).toBeHidden();

  // 音效开回来，再关讲解语音：音效保持开。
  await toggleSoundInSettings();
  await expect.poll(async () => (await readSettings(page)).soundEnabled).toBe(true);
  await page.getByRole('button', { name: '更多设置' }).click();
  await narrationToggle.click();
  await expect(narrationToggle).toContainText('讲解语音关');
  await expect(narrationToggle).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await readSettings(page)).narrationEnabled).toBe(false);
  expect((await readSettings(page)).soundEnabled).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('narration-toggle-off.png') });
});
