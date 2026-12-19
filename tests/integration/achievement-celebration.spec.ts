import { expect, test, type Page } from '@playwright/test';
import { formatOperatorSymbol } from '../../packages/web/src/core/math/fraction';
import { solve24 } from '../../packages/web/src/core/math/solver';

/**
 * 成就解锁庆祝（UX 升级第一批第 3 项）：
 * 解锁瞬间弹庆祝层（徽章名 + 解锁条件，1.2 秒自动收起），结算页新解锁的
 * 徽章逐个 stagger 弹出。全新浏览器上下文自带空 IndexedDB，即新用户状态。
 */

async function clickCard(page: Page, value: string, occurrence = 0): Promise<void> {
  await page
    .getByRole('button', { name: `数字卡片 ${value}` })
    .nth(occurrence)
    .click();
}

async function clickOperator(page: Page, op: '+' | '-' | '*' | '/'): Promise<void> {
  await page.getByRole('button', { name: `运算符 ${formatOperatorSymbol(op)}` }).click();
}

/** 读对局页初始 4 张牌的数值（aria-label `数字卡片 N`）。 */
async function readInitialNumbers(page: Page): Promise<[number, number, number, number]> {
  await expect(page.locator('.num-card')).toHaveCount(4);
  const labels = await page
    .locator('.num-card')
    .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''));
  const numbers = labels.map((label) => Number(label.replace('数字卡片 ', '').trim()));
  expect(numbers).toHaveLength(4);
  for (const n of numbers) expect(Number.isInteger(n)).toBe(true);
  return numbers as [number, number, number, number];
}

/** 用求解器的一条解法按步点卡；每步融合后等步骤轨迹出现再点下一步，避免撞上 285ms 飞卡动画的锁。 */
async function solvePuzzle(page: Page, numbers: [number, number, number, number]): Promise<void> {
  const { solutions } = solve24(numbers, 12);
  expect(solutions.length).toBeGreaterThan(0);
  const solution = solutions.find((s) => !s.usesFraction && !s.usesNegative) ?? solutions[0]!;
  for (let i = 0; i < solution.steps.length; i++) {
    const step = solution.steps[i]!;
    const sameValue = step.leftText === step.rightText;
    // 融合后的新卡会自动选中：下一步左卡若正是它，再点一次会取消选中导致
    // 后续融合不发生（2026-12-13 每日题 7/3/4/4 暴露）。已选中则跳过点击。
    const leftCard = page.getByRole('button', { name: `数字卡片 ${step.leftText}` }).first();
    const leftClass = (await leftCard.getAttribute('class')) ?? '';
    if (!leftClass.includes('selected')) await leftCard.click();
    await clickOperator(page, step.op);
    await clickCard(page, step.rightText, sameValue ? 1 : 0);
    await expect(page.locator('.steps-trail')).toContainText(`第${i + 1}步`);
  }
}

test('daily puzzle first solve pops the celebration and staggers the badge on the summary', async ({ page }) => {
  // 并行满载的 CI/共享机上解锁是异步写库，庆祝出现可能晚于默认 5 秒轮询，单独放宽。
  test.setTimeout(60000);
  await page.goto('/#/');

  await page.getByRole('button', { name: /每日一题/ }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  await expect(page.locator('.focus-progress-meta')).toContainText('第 1 / 1 题');

  const numbers = await readInitialNumbers(page);
  await solvePuzzle(page, numbers);

  // 解锁瞬间：庆祝层出现，带徽章名与解锁条件
  const celebration = page.getByTestId('achievement-celebration');
  await expect(celebration).toBeVisible({ timeout: 10000 });
  await expect(celebration).toContainText('初次升空');
  await expect(celebration).toContainText('成功算出你的第 1 道 24 点题目');

  // 1.2 秒后自动收起
  await expect(celebration).toBeHidden({ timeout: 5000 });

  // 单题局：点“完成并查看战绩”进结算页，新解锁徽章逐个弹出
  await page.getByRole('button', { name: '完成并查看战绩' }).click();
  await expect(page).toHaveURL(/#\/math24\/summary$/);
  const badges = page.getByTestId('summary-new-badge');
  await expect(badges.first()).toBeVisible();
  await expect(badges.first()).toContainText('初次升空');
  await expect(badges.first()).toContainText('成功算出你的第 1 道 24 点题目');
  expect(await badges.count()).toBeGreaterThanOrEqual(1);
});

test('tutorial first solve pops the achievement celebration', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/#/');

  await page.getByRole('button', { name: '开始今日首战' }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);

  // 演示题 [8, 8, 4, 4]：8+8=16，4+4=8，16+8=24
  await clickCard(page, '8', 0);
  await clickOperator(page, '+');
  await clickCard(page, '8', 1);
  await expect(page.locator('.steps-trail')).toContainText('第1步');

  await clickCard(page, '4', 0);
  await clickOperator(page, '+');
  await clickCard(page, '4', 1);
  await expect(page.locator('.steps-trail')).toContainText('第2步');

  await clickCard(page, '16', 0);
  await clickOperator(page, '+');
  await clickCard(page, '8', 0);

  const celebration = page.getByTestId('achievement-celebration');
  await expect(celebration).toBeVisible({ timeout: 10000 });
  await expect(celebration).toContainText('初次升空');
  await expect(celebration).toBeHidden({ timeout: 5000 });
});
