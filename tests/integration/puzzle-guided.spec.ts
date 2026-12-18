import { expect, test } from '@playwright/test';

test('average puzzle reveals the total before the average', async ({ page }) => {
  await page.goto('/#/puzzles/g5-average-climb');

  await expect(page.getByRole('heading', { name: '四次攀岩得分' })).toBeVisible();
  await page.getByRole('button', { name: /开始分步引导/ }).click();

  const formula = page.locator('.iq-formula-box');
  // CPA 过渡两步 + intro 之后才是 total 步。
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(formula).toContainText('88 + 96 + 92 + 84 = 360 分');
  await expect(formula).not.toContainText('360 ÷ 4');

  await page.getByRole('button', { name: '下一步' }).click();
  await expect(formula).toContainText('360 ÷ 4 = 90 分');
});

test('learning goal shows at the opening and again beside the takeaway at the end', async ({ page }, testInfo) => {
  await page.goto('/#/puzzles/g3-chicken');

  const openingGoal = page.locator('.puzzle-goal-opening .puzzle-goal-text');
  await expect(page.locator('.puzzle-goal-opening')).toBeVisible();
  await expect(openingGoal).toContainText('学会用假设法分清鸡和兔');
  const goalText = (await openingGoal.textContent())?.trim();
  expect(goalText).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath('w5-goal-opening.png') });

  // 进入引导第一步时开头目标还在；跳到最后一步后在口诀卡片旁复现同一句。
  await page.getByRole('button', { name: '一步步看' }).click();
  await expect(page.locator('.puzzle-goal-opening')).toBeVisible();
  await page.locator('.mini-step-dot').last().click();

  await expect(page.locator('.puzzle-takeaway-card')).toBeVisible();
  const review = page.locator('.puzzle-goal-review');
  await expect(review).toBeVisible();
  await expect(review.locator('.puzzle-goal-text')).toHaveText(goalText as string);
  await expect(review).toContainText('你学会了吗');
  await review.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('w5-goal-review.png') });
});

test('learning goal adapts to variant numbers', async ({ page }) => {
  await page.goto('/#/puzzles/g3-chicken');
  const originalGoal = (await page.locator('.puzzle-goal-opening .puzzle-goal-text').textContent())?.trim();

  await page.goto('/#/puzzles/g3-chicken~v1');
  const variantGoal = page.locator('.puzzle-goal-opening .puzzle-goal-text');
  await expect(variantGoal).toBeVisible();
  await expect(variantGoal).toContainText('学会用假设法分清鸡和兔');
  // 等变式页渲染完再比，避免读到上一页还没换掉的目标句。
  await expect(page.locator('.puzzle-q')).toContainText('变式一');
  await expect(variantGoal).not.toHaveText(originalGoal as string);
});

test('remainder puzzle adds bags one by one during guidance', async ({ page }) => {
  await page.goto('/#/puzzles/g2-remainder-candy');

  await expect(page.getByRole('heading', { name: '糖果装袋' })).toBeVisible();
  await page.getByRole('button', { name: /开始分步引导/ }).click();
  // 首袋只停留约 180ms，expect 轮询间隔可能整段错过；点击前装采样器记录袋数序列。
  await page.evaluate(() => {
    const w = window as unknown as { __bagCounts: number[]; __bagTimer: number };
    w.__bagCounts = [];
    w.__bagTimer = window.setInterval(() => {
      w.__bagCounts.push(document.querySelectorAll('.remainder-bag').length);
    }, 30);
  });
  await page.getByRole('button', { name: '下一步' }).click();

  await expect(page.locator('.remainder-bag')).toHaveCount(8, { timeout: 8000 });
  const bagCounts = await page.evaluate(() => {
    const w = window as unknown as { __bagCounts: number[]; __bagTimer: number };
    window.clearInterval(w.__bagTimer);
    return w.__bagCounts;
  });
  expect(bagCounts).toContain(1);
  await expect(page.locator('.remainder-bag.latest')).toHaveCount(1);

  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.locator('.remainder-bag')).toHaveCount(8);
});

test('variant entry lives in problem page, lobby random opens original', async ({ page }) => {
  await page.goto('/#/puzzles');
  await expect(page.getByRole('button', { name: '变式 1' })).toHaveCount(0);
  await page.locator('[data-puzzle-row]').first().click();
  await page.getByRole('button', { name: /换个数字/ }).click();
  await page.getByRole('button', { name: '变式 1' }).click();

  await expect(page).toHaveURL(/~v1$/);
  await expect(page.locator('.puzzle-q')).toContainText('变式一');

  await page.goto('/#/puzzles');
  await page.getByRole('button', { name: '随机一题' }).click();

  await expect(page).toHaveURL(/#\/puzzles\//);
  await expect(page.locator('.puzzle-q')).toBeVisible();
});

test('focus view switches to another variant from the practice menu', async ({ page }) => {
  await page.goto('/#/puzzles/g3-chicken');

  await page.getByRole('button', { name: /举一反三/ }).click();
  await page.getByRole('button', { name: '变式 2' }).click();

  await expect(page).toHaveURL(/~v2$/);
  await expect(page.locator('.puzzle-q')).toContainText('变式二');
});

test.describe('mobile puzzle stage', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('guided stages stay inside the mobile viewport', async ({ page }) => {
    const cases = [
      'g6-combination-menu',
      'g6-substitution-energy',
      'g6-average-fundraising',
      'g6-area-park',
      'g6-remainder-boxes',
      'g6-remainder-boxes~v1',
    ];

    for (const id of cases) {
      await page.goto(`/#/puzzles/${id}`);
      await page.getByRole('button', { name: /开始分步引导/ }).click();
      await page.locator('.mini-step-dot').last().click();

      await expect(page.locator('.iq-stage')).toBeVisible();
      // 点最后一步后纸面/坞有入场与内容高度动画，单次采样会量到动画中间帧
      // （CI 曾量到 gap=-3.34 的瞬时重叠）。等纸面与坞内无运行中动画、
      // 且两者的位置连续多帧稳定后，再按原口径断言最终布局。
      await page.evaluate(() => {
        const w = window as unknown as { __paperDockSignature?: string; __paperDockStable?: number };
        delete w.__paperDockSignature;
        delete w.__paperDockStable;
      });
      await page.waitForFunction(
        () => {
          const paperEl = document.querySelector('.focus-puzzle-paper');
          const dockEl = document.querySelector('.focus-bottom-dock');
          if (!paperEl || !dockEl) return false;
          // 单步重播 priming 初态停留期布局是瞬态（上一歩内容），不算稳定终态。
          if (document.querySelector('.puzzle-stage-shell')?.getAttribute('data-priming') === 'true') return false;
          const running = document
            .getAnimations()
            .some(
              (animation) =>
                animation.playState === 'running' &&
                animation.effect instanceof KeyframeEffect &&
                animation.effect.target instanceof Element &&
                (paperEl.contains(animation.effect.target) || dockEl.contains(animation.effect.target)),
            );
          const paper = paperEl.getBoundingClientRect();
          const dock = dockEl.getBoundingClientRect();
          const signature = [paper.top, paper.bottom, dock.top, dock.bottom]
            .map((value) => Math.round(value * 10) / 10)
            .join('/');
          const w = window as unknown as { __paperDockSignature?: string; __paperDockStable?: number };
          if (!running && w.__paperDockSignature === signature) {
            w.__paperDockStable = (w.__paperDockStable ?? 0) + 1;
          } else {
            w.__paperDockSignature = signature;
            w.__paperDockStable = 0;
          }
          return (w.__paperDockStable ?? 0) >= 5;
        },
        undefined,
        { timeout: 10000 },
      );
      const layout = await page.evaluate(() => {
        const paper = document.querySelector('.focus-puzzle-paper')?.getBoundingClientRect();
        const dock = document.querySelector('.focus-bottom-dock')?.getBoundingClientRect();
        return {
          scrollWidth: document.documentElement.scrollWidth,
          paperDockGap: paper && dock ? dock.top - paper.bottom : Number.NaN,
        };
      });
      await expect(layout.scrollWidth).toBeLessThanOrEqual(375);
      await expect(layout.paperDockGap).toBeGreaterThanOrEqual(8);
    }
  });

  test('learning goal fits the mobile viewport at the opening and the end', async ({ page }) => {
    await page.goto('/#/puzzles/g6-average-fundraising');
    await expect(page.locator('.puzzle-goal-opening')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

    await page.getByRole('button', { name: '一步步看' }).click();
    await page.locator('.mini-step-dot').last().click();
    await expect(page.locator('.puzzle-goal-review')).toBeVisible();
    await expect(page.locator('.puzzle-goal-review')).toContainText('你学会了吗');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
});

test.describe('single-step replay', () => {
  test.beforeEach(async ({ page }) => {
    // 讲解语音已与全局音效解绑：显式关讲解语音，重播采样只受动画与阅读停留影响。
    await page.goto('/#/puzzles/g4-meet');
    await page.getByRole('button', { name: /开始分步引导/ }).click();
    await page.getByRole('button', { name: '更多设置' }).click();
    await page.locator('[data-narration-toggle]').click();
    await expect(page.locator('[data-narration-toggle]')).toContainText('讲解语音关');
    await page.getByRole('button', { name: '更多设置' }).click();
  });

  test('journey dot replays the move tween from the start state', async ({ page }, testInfo) => {
    // 先到终态（答案步），再点中间的 move 步圆点
    await page.locator('.mini-step-dot').last().click();
    await expect(page.locator('.iq-legend-row')).toContainText('已走 120 km');

    await page.evaluate(() => {
      const w = window as unknown as { __samples: number[]; __timer: number };
      w.__samples = [];
      w.__timer = window.setInterval(() => {
        const text = document.querySelector('.iq-legend-row')?.textContent ?? '';
        const match = text.match(/已走 (\d+) km/);
        if (match) w.__samples.push(Number(match[1]));
      }, 30);
    });
    await page.locator('.mini-step-dot').nth(1).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: testInfo.outputPath('journey-replay-mid.png') });
    await expect(page.locator('.iq-legend-row')).toContainText('已走 120 km', { timeout: 5000 });
    // DOM 断言先看到 120 时，30ms 间隔的采样器可能还没采到最后一帧
    // （CI 曾采到末值 118）。等采样器自己采到终态再停表，断言口径不变。
    await page.waitForFunction(
      () => {
        const w = window as unknown as { __samples: number[] };
        return w.__samples[w.__samples.length - 1] === 120;
      },
      undefined,
      { timeout: 5000 },
    );
    const samples = await page.evaluate(() => {
      const w = window as unknown as { __samples: number[]; __timer: number };
      window.clearInterval(w.__timer);
      return w.__samples;
    });
    // 经历了初态（接近 0）和中间值，而不是瞬间跳到终态 120
    expect(Math.min(...samples)).toBeLessThan(20);
    expect(samples.some((value) => value > 20 && value < 110)).toBe(true);
    expect(samples[samples.length - 1]).toBe(120);
    // 重播完停在该步，不自动连播到答案步
    await expect(page.locator('.mini-step-tag')).toContainText('2/3');
  });

  test('average prev replays the discrete level transition; rapid dots do not cross steps', async ({
    page,
  }, testInfo) => {
    await page.goto('/#/puzzles/g5-average-climb');
    await expect(page.getByRole('heading', { name: '四次攀岩得分' })).toBeVisible();
    await page.getByRole('button', { name: /开始分步引导/ }).click();
    await page.locator('.mini-step-dot').last().click();
    await expect(page.locator('.average-value').first()).toHaveText('90');

    await page.evaluate(() => {
      const w = window as unknown as { __samples: number[]; __timer: number };
      w.__samples = [];
      w.__timer = window.setInterval(() => {
        const el = document.querySelector('.average-bar-fill');
        if (el) w.__samples.push(el.getBoundingClientRect().height);
      }, 16);
    });
    // 上一步回到 level 步：柱子先回原始高度（88）再过渡到平均高度（90）
    await page.getByRole('button', { name: '上一步' }).click();
    await page.waitForTimeout(180);
    await page.screenshot({ path: testInfo.outputPath('average-replay-mid.png') });
    await page.waitForTimeout(1600);
    const samples = await page.evaluate(() => {
      const w = window as unknown as { __samples: number[]; __timer: number };
      window.clearInterval(w.__timer);
      return w.__samples;
    });
    const finalHeight = samples[samples.length - 1] ?? 0;
    expect(Math.min(...samples)).toBeLessThan(finalHeight - 2);
    await expect(page.locator('.mini-step-tag')).toContainText('5/6');

    // 快速连点圆点：只演最后一步，不串步、不连播
    await page.locator('.mini-step-dot').nth(5).click();
    await page.locator('.mini-step-dot').nth(0).click();
    await page.locator('.mini-step-dot').nth(3).click();
    await expect(page.locator('.mini-step-tag')).toContainText('4/6');
    await expect(page.locator('.iq-formula-box')).toContainText('88 + 96 + 92 + 84 = 360 分');
    await page.waitForTimeout(1500);
    await expect(page.locator('.mini-step-tag')).toContainText('4/6');
  });
});
