import { expect, test, type Page } from '@playwright/test';

/** 注意力信号统一组件（第一批第 3 项）：高亮当前元素、其余变淡、字幕关键词加粗。 */

async function startGuided(page: Page, id: string): Promise<void> {
  await page.goto(`/#/puzzles/${id}`);
  // 思考态不加信号：没有任何元素被变淡，孩子可自由动手。
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-active', 'false');
  await expect(page.locator('.attention-dim')).toHaveCount(0);
  await page.getByRole('button', { name: /一步步看/ }).click();
  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-active', 'true');
}

async function expectDimmed(page: Page, selector: string): Promise<void> {
  const el = page.locator(selector).first();
  await expect(el).toHaveClass(/attention-dim/);
  await expect
    .poll(async () => Number(await el.evaluate((node) => getComputedStyle(node).opacity)))
    .toBeCloseTo(0.4, 1);
}

test('balance diff step spotlights the excess with a bracket badge', async ({ page }, testInfo) => {
  await startGuided(page, 'g1-balance-apple');
  await page.getByRole('button', { name: '下一步' }).click();

  await expect(page.locator('.attention-frame')).toHaveAttribute('data-attention-focus', 'excess');
  await expect(page.locator('.balance-token.attention-focus').first()).toBeVisible();
  await expectDimmed(page, '.iq-legend-row');
  const badge = page.locator('.attention-badge');
  await expect(badge).toBeVisible();
  await expect(badge).toContainText('差');
  // 徽章不拦截点击。
  await expect(badge).toHaveCSS('pointer-events', 'none');
  // 字幕关键词加粗。
  await expect(page.locator('.puzzle-caption-key').first()).toBeVisible();

  await page.screenshot({ path: testInfo.outputPath('attention-balance-diff.png'), fullPage: true });

  // 引导暂停时手动控件仍可点（变淡不等于禁用）。
  const moveBtn = page.getByRole('button', { name: /往下移 1 个/ });
  await expect(moveBtn).toBeEnabled();
  await moveBtn.click();
  await expect(page.getByRole('button', { name: '重置' })).toBeVisible();
});

test('segment align step highlights the diff bar, method toggle stays usable', async ({ page }, testInfo) => {
  await startGuided(page, 'g3-sum-diff-1');
  // CPA 过渡两步 + intro 之后才是 align 步。
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();

  await expect(page.locator('.seg-bar.bar-diff')).toHaveClass(/attention-focus/);
  await expectDimmed(page, '.seg-bar.bar-small');
  await expect(page.locator('.attention-badge')).toContainText('差');

  await page.screenshot({ path: testInfo.outputPath('attention-segment-diff.png'), fullPage: true });

  const padBtn = page.getByRole('button', { name: /补短法/ });
  await expect(padBtn).not.toHaveClass(/attention-dim/);
  await padBtn.click();
  await expect(padBtn).toHaveClass(/active-chip/);
});

test('shape sweep dims the grid and rings the current rect', async ({ page }, testInfo) => {
  await startGuided(page, 'g1-grid22');
  // 步内信息拆分后 intro 分成「先看整张图 / 按大小分类」两步，sweep 是第三步。
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();

  await expect(page.locator('.shape-hl')).toHaveClass(/attention-focus/);
  await expectDimmed(page, '.shape-cell.on');
  await expect(page.locator('.puzzle-caption-key').first()).toBeVisible();

  await page.screenshot({ path: testInfo.outputPath('attention-shape-sweep.png'), fullPage: true });
});

test('average total step focuses the formula and keeps the slider usable', async ({ page }) => {
  await startGuided(page, 'g5-average-climb');
  // CPA 过渡两步 + intro 之后才是 total 步。
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();

  await expect(page.locator('.iq-formula-box')).toHaveClass(/attention-focus/);
  await expectDimmed(page, '.average-column');
  const slider = page.getByLabel('猜平均数');
  await expect(slider).toBeEnabled();
  const before = await slider.inputValue();
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).not.toHaveValue(before);
});

test('queue adjust step marks the hero as the unknown +1', async ({ page }) => {
  await startGuided(page, 'g1-queue-fb');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();

  await expect(page.locator('.queue-person.hero')).toHaveClass(/attention-focus/);
  await expectDimmed(page, '.queue-person.left-group');
  await expect(page.locator('.attention-badge')).toContainText('?');

  // 变淡的小朋友仍可点，手动换位不受信号阻挡（等单步重播结束、舞台恢复可点）。
  await expect(page.locator('.queue-person.left-group').first()).toHaveClass(/clickable/);
  await page.locator('.queue-person.left-group').first().click();
  await expect(page.getByRole('button', { name: '还原原题' })).toBeVisible();
});
