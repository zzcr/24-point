import { expect, test } from '@playwright/test';

/**
 * 错题拆解支架（第二批第 9 项）：思考态「卡住了？拆成小步」入口本地可演示；
 * 第 8 项答错回调接入后走同一条 request-scaffold 通道打开同一组件。
 * 验收口径：出现拆解步骤而非答案，全程无红叉、可退出。
 */
test('thinking dock scaffold reveals three small steps instead of the answer', async ({ page }, testInfo) => {
  await page.goto('/#/puzzles/g3-chicken');
  await expect(page.getByRole('heading', { name: '小鸡和小兔' })).toBeVisible();

  await page.getByRole('button', { name: /拆成小步/ }).click();
  const scaffold = page.locator('[data-error-scaffold]');
  await expect(scaffold).toBeVisible();
  await expect(scaffold).toContainText('拆成小步，慢慢来');

  // 一步一步揭示：先回图画，再小数字同构小例，最后只问中间量。
  await expect(scaffold.locator('[data-scaffold-step]')).toHaveCount(1);
  await expect(scaffold.locator('[data-scaffold-step="picture"]')).toContainText('回到图上');
  await page.getByRole('button', { name: '下一小步' }).click();
  await expect(scaffold.locator('[data-scaffold-step="small-example"]')).toContainText('小例');
  await page.getByRole('button', { name: '下一小步' }).click();
  await expect(scaffold.locator('[data-scaffold-step]')).toHaveCount(3);
  await expect(scaffold.locator('[data-scaffold-step="middle-quantity"]')).toContainText('只问一步');

  // 不泄露原题答案：口诀公式不出现，也没有红叉。
  await expect(scaffold).not.toContainText('兔 = (26');
  await expect(scaffold).not.toContainText('✗');
  await scaffold.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('w9-scaffold-steps.png') });

  // 反复卡住才出策略提示。
  await expect(scaffold.locator('[data-scaffold-strategy]')).toHaveCount(0);
  await page.getByRole('button', { name: '还是卡住' }).click();
  await expect(scaffold.locator('[data-scaffold-strategy]')).toHaveCount(0);
  await page.getByRole('button', { name: '还是卡住' }).click();
  await expect(scaffold.locator('[data-scaffold-strategy]')).toContainText('策略：');
  await scaffold.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('w9-scaffold-strategy.png') });

  // 做完拆解给一道同类题，并能跳过去自己做。
  await page.getByRole('button', { name: '试试同类题' }).click();
  const similar = scaffold.locator('[data-scaffold-similar]');
  await expect(similar).toBeVisible();
  await expect(similar).toContainText('试试这道同类题');
  await scaffold.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('w9-scaffold-similar.png') });

  await page.getByRole('button', { name: '去做这道同类题' }).click();
  await expect(page).toHaveURL(/g3-chicken~[vr]\d+$/);
  await expect(page.locator('[data-error-scaffold]')).toHaveCount(0);
});

test('scaffold can be exited back to thinking without penalty marks', async ({ page }) => {
  await page.goto('/#/puzzles/g1-balance-apple');
  await page.getByRole('button', { name: /拆成小步/ }).click();

  const scaffold = page.locator('[data-error-scaffold]');
  await expect(scaffold).toBeVisible();
  await expect(scaffold.locator('[data-scaffold-step="picture"]')).toContainText('姐姐有 10 个');
  // 移多补少答案是移 3 个，拆解第一步不报答案。
  await expect(scaffold).not.toContainText('移动数');

  await page.getByRole('button', { name: '先自己想想' }).click();
  await expect(page.locator('[data-error-scaffold]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /开始分步引导/ })).toBeVisible();
});

test.describe('mobile scaffold', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('scaffold and thinking dock fit the mobile viewport', async ({ page }) => {
    await page.goto('/#/puzzles/g3-chicken');
    await page.getByRole('button', { name: /拆成小步/ }).click();
    await expect(page.locator('[data-error-scaffold]')).toBeVisible();
    await page.getByRole('button', { name: '下一小步' }).click();
    await page.getByRole('button', { name: '下一小步' }).click();
    await expect(page.locator('[data-scaffold-step]')).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
});

test('mastery wrong answer opens the scaffold with the check hint, not the answer', async ({ page }) => {
  // 第 8 项答错回调链路：讲完 → 小检验答错 →「拆小步帮帮我」emit
  // request-scaffold(MasteryScaffoldRequest) → PuzzleFocusView 打开同一支架，
  // 检查题 scaffoldHint 经 scaffoldHint prop 展示在支架顶部。
  await page.goto('/#/puzzles/g3-chicken');
  await expect(page.getByRole('heading', { name: '小鸡和小兔' })).toBeVisible();
  await page.getByRole('button', { name: '一步步看' }).click();
  await page.locator('.mini-step-dot').last().click();
  await expect(page.locator('.mastery-panel')).toBeVisible();
  await page.locator('.mastery-panel').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: '开始小检验' }).click();
  await expect(page.locator('.mastery-question')).toContainText('第 1 / 3 题 · 换个数字');

  // 答错（正解 6 只）：先只有温和提示，支架还没打开。
  await page.locator('[data-mastery-option="7"]').click();
  await expect(page.locator('.mastery-feedback')).toContainText('差一点点');
  await expect(page.locator('[data-error-scaffold]')).toHaveCount(0);

  await page.getByRole('button', { name: '拆小步帮帮我' }).click();
  const scaffold = page.locator('[data-error-scaffold]');
  await expect(scaffold).toBeVisible();
  // 请求确实来自这道检查题，且 hint 是检查题的方向提示而非答案。
  await expect(page.locator('.mastery-panel')).toHaveAttribute(
    'data-scaffold-check',
    'g3-chicken-mastery-same-model',
  );
  await expect(scaffold.locator('.error-scaffold-hint')).toContainText('先假设全是');
  await expect(scaffold.locator('[data-scaffold-step="picture"]')).toContainText('回到图上');
  await expect(scaffold).not.toContainText('✗');

  // 退出支架后检验还在原地，能继续答对走下去（无惩罚、不锁死）。
  await page.getByRole('button', { name: '先自己想想' }).click();
  await expect(page.locator('[data-error-scaffold]')).toHaveCount(0);
  await page.locator('.mastery-panel').scrollIntoViewIfNeeded();
  await page.locator('[data-mastery-option="6"]').click();
  await expect(page.locator('.mastery-question')).toContainText('第 2 / 3 题 · 换个情境');
});
