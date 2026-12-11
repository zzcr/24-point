import { expect, test, type Page } from '@playwright/test';

/**
 * 第二批第 11 项：真实位移动画。
 * - balance「飞一半」：token 带稳定身份从上排飞到下排，飞行中途
 *   （data-flip-state="flying"、transform 非零、位置在两排之间）可观测；
 * - segment 和差：截长飞离、补短飞入、切回飞回、solve-large 飞回贴合；
 * - 慢放档下飞行同步变慢（用慢放档把中途窗口拉宽，断言不靠精确时序）；
 * - 减弱动效下不飞（无 flying、无 transform），150ms 淡入后落位；
 * - 单步重播 move 步，飞行重演。
 */

async function patchSettings(page: Page, patch: Record<string, unknown>): Promise<void> {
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

async function openGuided(page: Page, id: string): Promise<void> {
  await page.goto(`/#/puzzles/${id}`);
  await page.getByRole('button', { name: '一步步看' }).click();
  await expect(page.locator('.mini-step-tag')).toContainText('1/');
}

/** 切到慢放档（正常 → 稍慢 → 慢放），飞行时长翻倍，中途状态窗口更宽。 */
async function setSlowest(page: Page): Promise<void> {
  await page.getByRole('button', { name: '更多设置' }).click();
  const toggle = page.locator('[data-speed-toggle]');
  await toggle.click();
  await toggle.click();
  await expect(toggle).toHaveAttribute('data-speed', 'slowest');
  // 关掉设置浮层，免得它挡住步骤圆点等控件。
  await page.getByRole('button', { name: '更多设置' }).click();
}

/** 等某个选择器出现飞行中途状态：flying 标记 + transform 非 none。 */
async function expectFlying(page: Page, selector: string): Promise<void> {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(`${sel}[data-flip-state="flying"]`);
      return !!el && getComputedStyle(el).transform !== 'none';
    },
    selector,
    { timeout: 8000 },
  );
}

async function expectFlightDone(page: Page): Promise<void> {
  await expect.poll(async () => page.locator('[data-flip-state="flying"]').count(), { timeout: 8000 }).toBe(0);
}

test('balance 飞一半：token 从上排飞到下排，中途在两排之间，单步重播重演', async ({ page }, testInfo) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await openGuided(page, 'g1-balance-apple');
  await setSlowest(page);

  // intro → diff：只切出多出部分，还不飞。
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.locator('.balance-token.is-excess').first()).toBeVisible();
  await expectFlightDone(page);

  // diff → move：「飞一半」3 个 token 真的跨排飞过去。
  await page.getByRole('button', { name: '下一步' }).click();
  await expectFlying(page, '.balance-token.is-moved');
  // 中途位置在两排之间（不是瞬间出现在下排）。
  await page.waitForFunction(
    () => {
      const rows = document.querySelectorAll('.balance-row');
      const flying = document.querySelector('.balance-token.is-moved[data-flip-state="flying"]');
      if (rows.length < 2 || !flying) return false;
      const center = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      };
      const y = center(flying);
      return y > center(rows[0]!) + 4 && y < center(rows[1]!) - 4;
    },
    undefined,
    { timeout: 8000 },
  );
  await page.screenshot({ path: testInfo.outputPath('flip-balance-mid-flight.png'), fullPage: true });

  await expectFlightDone(page);
  await expect(page.locator('.balance-token.is-moved')).toHaveCount(3);
  await expect(page.locator('.iq-legend-row')).toContainText('两排一样多啦');

  // 单步重播 move 步（第 3 个圆点）：飞行重演一遍。
  // 用 MutationObserver 记录 flying 标记出现过，避免机器忙时轮询错过飞行窗口。
  await page.evaluate(() => {
    const w = window as unknown as { __flipReplaySeen: boolean };
    w.__flipReplaySeen = false;
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        const el = record.target as HTMLElement;
        if (el.dataset?.flipState === 'flying' && el.classList.contains('is-moved')) {
          w.__flipReplaySeen = true;
          observer.disconnect();
        }
      }
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-flip-state'], subtree: true });
  });
  await page.locator('.mini-step-dot').nth(2).click();
  await expect
    .poll(async () => page.evaluate(() => (window as unknown as { __flipReplaySeen: boolean }).__flipReplaySeen), {
      timeout: 8000,
    })
    .toBe(true);
  await expectFlightDone(page);
  await expect(page.locator('.balance-token.is-moved')).toHaveCount(3);
});

test('segment 和差：截长飞离、补短飞入、切回飞回、加回时飞回贴合', async ({ page }, testInfo) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: false });
  await openGuided(page, 'g3-sum-diff-1');
  await setSlowest(page);

  // CPA 过渡两步 + intro → align（截长法默认）：差段被剪掉，向右上方飞离。
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await expectFlying(page, '.seg-bar.bar-diff');
  await page.screenshot({ path: testInfo.outputPath('flip-segment-cut-mid-flight.png'), fullPage: true });
  await expectFlightDone(page);
  await expect(page.locator('.seg-bar.bar-diff')).toHaveClass(/is-cut/);

  // 切补短法：pad 段从差段处飞到小数末尾。
  await page.getByRole('button', { name: /补短法/ }).click();
  await expectFlying(page, '.seg-bar.bar-pad');
  await expectFlightDone(page);
  await expect(page.locator('.seg-bar.bar-pad')).toBeVisible();

  // 切回截长法：pad 段以幽灵影子飞回差段处消失，差段再飞离。
  await page.getByRole('button', { name: /截长法/ }).click();
  await expectFlying(page, '.flip-ghost');
  await expectFlightDone(page);
  await expect(page.locator('.seg-bar.bar-pad')).toHaveCount(0);
  await expect(page.locator('.seg-bar.bar-diff')).toHaveClass(/is-cut/);

  // align → solve → solve-large：「加回剪掉的差」差段飞回贴合恢复实心。
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await expectFlying(page, '.seg-bar.bar-diff');
  await expectFlightDone(page);
  await expect(page.locator('.seg-bar.bar-diff')).not.toHaveClass(/is-cut/);
});

test('减弱动效：balance 不飞、无 transform，淡入后落位', async ({ page }) => {
  await patchSettings(page, { narrationEnabled: false, soundEnabled: true, reducedMotion: true });
  await openGuided(page, 'g1-balance-apple');
  await expect(page.locator('.puzzle-stage-shell')).toHaveAttribute('data-reduced-fade', 'true');

  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();

  // 落位完成：3 个 token 已到下排、两排一样多。
  await expect(page.locator('.balance-token.is-moved')).toHaveCount(3);
  await expect(page.locator('.iq-legend-row')).toContainText('两排一样多啦');
  // 全程没有飞行状态，moved token 无 transform（只有 150ms 淡入）。
  await expect(page.locator('[data-flip-state="flying"]')).toHaveCount(0);
  const transforms = await page.evaluate(() =>
    [...document.querySelectorAll('.balance-token.is-moved')].map((el) => getComputedStyle(el).transform),
  );
  expect(transforms).toEqual(['none', 'none', 'none']);
});
