import { expect, test } from '@playwright/test';

test.describe('life theatre', () => {
  test('mobile 390: 生活语文对话、重选不惩罚、刷新恢复、完成点亮', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chinese');
    await page.getByRole('button', { name: /生活小剧场/ }).click();
    await expect(page).toHaveURL(/#\/subjects\/chinese\/life/);
    await expect(page.locator('.life-card')).toHaveCount(14);

    await page.locator('.life-card', { hasText: '早上打招呼' }).click();
    await expect(page.locator('.life-bubble').first()).toContainText('早上好呀');
    const choiceBox = await page.locator('.life-choice').first().boundingBox();
    expect(choiceBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    const fontSize = await page.locator('.life-bubble').first().evaluate(
      (el) => parseFloat(getComputedStyle(el).fontSize),
    );
    expect(fontSize).toBeGreaterThanOrEqual(15);

    // 选不太合适：温和反应 + 可重选，该选项置灰
    await page.locator('.life-choice', { hasText: '低着头快步走过去' }).click();
    await expect(page.locator('.life-bubble', { hasText: '打个招呼再走也不迟' })).toBeVisible();
    await expect(page.locator('.life-choice', { hasText: '低着头快步走过去' })).toBeDisabled();

    // 刷新恢复到当前轮次（继续入口）
    await page.reload();
    await page.getByRole('button', { name: /继续上次的情景/ }).click();
    await expect(page.locator('.life-bubble', { hasText: '打个招呼再走也不迟' })).toBeVisible();

    // 走完三轮
    await page.locator('.life-choice', { hasText: '李老师早上好' }).click();
    await page.locator('.life-choice', { hasText: '对不起，我现在就还给你' }).click();
    await page.locator('.life-choice', { hasText: '边走边聊' }).click();
    await expect(page.locator('.life-ending')).toContainText('情景完成');
    await page.getByRole('button', { name: '选其他情景' }).click();
    await expect(page.locator('.life-card', { hasText: '早上打招呼' })).toContainText('已完成');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
  test('mobile 390: 对话英语对照与生活任务卡完成', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/english');
    await page.getByRole('button', { name: /生活小剧场/ }).click();
    await expect(page.locator('.life-card')).toHaveCount(10);
    await page.locator('.life-card', { hasText: 'Say Hello' }).click();
    await page.getByRole('button', { name: '中文对照' }).click();
    await expect(page.locator('.life-alt-note')).toContainText('你叫什么名字');
    await page.locator('.life-choice', { hasText: 'Nice to meet you' }).click();
    await expect(page.locator('.life-bubble', { hasText: 'Nice to meet you too' })).toBeVisible();

    await page.goto('/#/subjects/biology/life');
    await expect(page.locator('.life-task-card')).toHaveCount(6);
    await page.locator('.life-task-card', { hasText: '数叶脉' }).getByRole('button', { name: '1 条主脉' }).click();
    await expect(page.locator('.life-tasks-meta')).toContainText('已完成 1/6');
    await page.reload();
    await expect(page.locator('.life-tasks-meta')).toContainText('已完成 1/6');
  });
  test('mobile 390: 历史穿越分支双结局与地图推荐', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/history/life');
    await expect(page.locator('.life-card')).toHaveCount(6);
    await page.locator('.life-card', { hasText: '造纸作坊' }).click();
    await page.locator('.life-choice', { hasText: '树皮、麻头' }).click();
    await page.locator('.life-choice', { hasText: '原来如此' }).click();
    await expect(page.locator('.life-ending')).toContainText('材料之路');
    await expect(page.getByRole('button', { name: '去历史地图看看' })).toBeVisible();
    // 重玩换一条路
    await page.getByRole('button', { name: '再玩一次' }).click();
    await page.locator('.life-choice', { hasText: '很多步骤' }).click();
    await page.locator('.life-choice', { hasText: '原来如此' }).click();
    await expect(page.locator('.life-ending')).toContainText('工艺之路');
  });
});
