import { expect, test } from '@playwright/test';

test.describe('life theatre', () => {
  test('mobile 390: 生活语文对话、重选不惩罚、刷新恢复、完成点亮', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/chinese');
    await page.getByRole('button', { name: /生活小剧场/ }).click();
    await expect(page).toHaveURL(/#\/subjects\/chinese\/life/);
    await expect(page.locator('.life-card')).toHaveCount(16);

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
    await expect(page.locator('.life-card')).toHaveCount(12);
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

test.describe('christmas life theatre', () => {
  test('mobile 390: 圣诞节窗口内语文/英语/任务卡置顶带角标并可完成对话', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime(new Date('2026-12-25T10:00:00+08:00'));
    await page.goto('/#/subjects/chinese/life');
    await expect(page.locator('.life-card').first()).toContainText('圣诞袜子里的星星');
    await expect(page.locator('.life-card').first().locator('.life-festival-badge')).toHaveText('圣诞');
    await expect(page.locator('.life-task-card').first()).toContainText('今晚找一颗星星');
    await expect(page.locator('.life-task-card').first()).toContainText('和大人一起');

    await page.locator('.life-card').first().click();
    await page.locator('.life-choice', { hasText: '这是我的，你别看' }).click();
    await expect(page.locator('.life-bubble', { hasText: '快乐会变多' })).toBeVisible();
    await page.locator('.life-choice', { hasText: '您陪我一起看好吗' }).click();
    await page.locator('.life-choice', { hasText: '路过的人都能看见' }).click();
    await page.locator('.life-choice', { hasText: '您也喝一杯' }).click();
    await page.locator('.life-choice', { hasText: '明年我也给您准备一只袜子' }).click();
    await expect(page.locator('.life-ending')).toContainText('快乐也分出去了');

    await page.goto('/#/subjects/english/life');
    await expect(page.locator('.life-card').first()).toContainText('Merry Christmas!');
    await page.locator('.life-card').first().click();
    await page.getByRole('button', { name: '中文对照' }).click();
    await expect(page.locator('.life-alt-note')).toContainText('好大一棵树');
    await page.locator('.life-choice', { hasText: 'Do you like the star' }).click();
    await page.locator('.life-choice', { hasText: 'I made one for you too' }).click();
    await expect(page.locator('.life-ending')).toContainText('Christmas cheer');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe('new year life theatre', () => {
  test('mobile 390: 元旦跨年窗口内语文/英语/任务卡置顶带角标并可完成对话', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime(new Date('2027-01-01T10:00:00+08:00'));
    await page.goto('/#/subjects/chinese/life');
    await expect(page.locator('.life-card').first()).toContainText('新年第一页');
    await expect(page.locator('.life-card').first().locator('.life-festival-badge')).toHaveText('元旦');
    await expect(page.locator('.life-task-card').first()).toContainText('给明年的自己留一句话');
    await expect(page.locator('.life-task-card').first()).toContainText('和大人一起');
    await page.locator('.life-card').first().click();
    await page.locator('.life-choice', { hasText: '别管我，我自己想' }).click();
    await expect(page.locator('.life-bubble', { hasText: '先回一句祝福' })).toBeVisible();
    await page.locator('.life-choice', { hasText: '奶奶新年好' }).click();
    await page.locator('.life-choice', { hasText: '这周每天练五道' }).click();
    await page.locator('.life-choice', { hasText: '您也一起吃' }).click();
    await page.locator('.life-choice', { hasText: '祝您新年身体健康' }).click();
    await expect(page.locator('.life-ending')).toContainText('写下能走的第一步');
    await page.goto('/#/subjects/english/life');
    await expect(page.locator('.life-card').first()).toContainText('Happy New Year!');
    await page.locator('.life-card').first().click();
    await page.getByRole('button', { name: '中文对照' }).click();
    await expect(page.locator('.life-alt-note')).toContainText('新笔记本');
    await page.locator('.life-choice', { hasText: 'What will you write' }).click();
    await page.locator('.life-choice', { hasText: 'Great plan' }).click();
    await expect(page.locator('.life-ending')).toContainText('kind words');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
