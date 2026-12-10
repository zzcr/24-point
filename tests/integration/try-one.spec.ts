import { expect, test, type Page } from '@playwright/test';

/**
 * 难度“试一题”入口（第二批第 13 项）：
 * 每颗难度星球旁有“试一题”按钮，不用先选难度就能试一档；
 * 单题局做完给一句难度建议（verdict），不计入正式战绩；
 * 试完可点“直接进入正式局”进同难度正式局。
 * 跳过路径覆盖 verdict（未解出 → 建议试上一档）；解出路径由单测覆盖。
 */

async function openLobby(page: Page) {
  await page.goto('/#/math24');
  await expect(page.getByRole('button', { name: /试一题/ }).first()).toBeVisible();
}

test('lobby shows one 试一题 button per difficulty planet', async ({ page }, testInfo) => {
  await openLobby(page);
  await expect(page.getByRole('button', { name: /试一题/ })).toHaveCount(5);
  await page.screenshot({ path: testInfo.outputPath('lobby-try-one.png') });
});

test('try one opens a single-question trial that does not count, then enters a formal game', async ({
  page,
}, testInfo) => {
  await openLobby(page);

  // 点第一颗星球（上手）的“试一题”，不用先选难度/模式。
  await page.getByRole('button', { name: /试一题.*上手|上手.*试一题/ }).first().click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.getByTestId('trial-badge')).toBeVisible();
  await expect(page.getByTestId('trial-badge')).toContainText('不计战绩');
  await expect(page.locator('.focus-progress-meta')).toContainText('第 1 / 1 题');
  await page.screenshot({ path: testInfo.outputPath('trial-play.png') });

  // 跳过本题：反馈坞说明试一题不进错题本。
  await page.getByRole('button', { name: '跳过', exact: true }).click();
  await expect(page.locator('.focus-dock-feedback')).toContainText('试一题不进错题本');
  await page.getByRole('button', { name: /完成并查看战绩/ }).click();

  // 结算页给一句难度建议（未解出 → 建议试上一档），并说明不计入正式战绩。
  await expect(page).toHaveURL(/#\/math24\/summary$/);
  const verdict = page.getByTestId('trial-verdict');
  await expect(verdict).toBeVisible();
  await expect(verdict).toContainText('这档有点难');
  await expect(verdict).toContainText('不计入正式战绩');
  // 结算庆祝约 1.2 秒播完再截，否则星爆遮住结算内容。
  await page.waitForTimeout(2500);
  await page.screenshot({ path: testInfo.outputPath('trial-summary.png') });

  // 试完可直接进正式局：同难度训练营 25 题，不再是试一题。
  await page.getByTestId('trial-enter-formal').click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.getByTestId('trial-badge')).toHaveCount(0);
  await expect(page.locator('.focus-progress-meta')).toContainText('第 1 / 25 题');
});

test('trial verdict for the easiest tier still offers a formal game', async ({ page }) => {
  await openLobby(page);
  await page.getByRole('button', { name: /试一题.*上手/ }).first().click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await page.getByRole('button', { name: '跳过', exact: true }).click();
  await page.getByRole('button', { name: /完成并查看战绩/ }).click();
  await expect(page).toHaveURL(/#\/math24\/summary$/);
  // 上手已是最易档，没有“更易一档”可推，但仍可直接进正式局。
  await expect(page.getByTestId('trial-try-easier')).toHaveCount(0);
  await expect(page.getByTestId('trial-enter-formal')).toBeVisible();
});
