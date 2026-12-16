import { expect, test, type Page } from '@playwright/test';

// 星芽消消乐：开局、提示交换消除、刷新恢复、达标结算可关闭。
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'starsprout.arcade.guideSeen.v1',
      JSON.stringify(['2048', 'sudoku', 'klotski', 'memory', 'slide', 'watersort', 'block', 'rainbow', 'triple', 'nonogram', 'falling', 'match3']),
    );
  });
});

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollX: window.scrollX,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.scrollX).toBe(0);
}

async function seedMatch3(page: Page, targetNeed: number, rowSpecial = false): Promise<void> {
  await page.goto('/#/games');
  await page.evaluate(({ need, rowSpecial: withSpecial }) => {
    const size = 7;
    const cells = Array.from({ length: size * size }, (_, index) => ({
      id: index + 1,
      kind: (Math.floor(index / size) + (index % size) * 2) % 5,
      special: 'none',
    }));
    // 埋一步可消：第一行 0 0 1，(1,2) 放 0，上滑交换成三连。
    cells[0] = { id: 1, kind: 0, special: 'none' };
    cells[1] = { id: 2, kind: 0, special: 'none' };
    cells[2] = { id: 3, kind: 1, special: 'none' };
    cells[9] = { id: 10, kind: 0, special: 'none' };
    // 称赞用例：三连里埋横条特殊，触发后应出中称赞中央大字。
    if (withSpecial) cells[0] = { id: 1, kind: 0, special: 'row' };
    localStorage.setItem(
      'starsprout.arcade.progress.v1',
      JSON.stringify({
        version: 1,
        games: {
          match3: {
            elapsedSeconds: 30,
            moves: 3,
            data: {
              state: {
                difficulty: 'easy',
                size,
                kindCount: 5,
                cells,
                clouds: Array(size * size).fill(0),
                target: { type: 'score', kind: -1, need, got: 0 },
                movesLeft: 20,
                moves: 3,
                score: 0,
                won: false,
                over: false,
                nextId: 100,
                rngSeed: 987654,
              },
              resultEmitted: false,
            },
          },
        },
      }),
    );
  }, { need: targetNeed, rowSpecial });
}

test('星芽消消乐开局、交换消除扣步、刷新恢复', async ({ page }, testInfo) => {
  await page.goto('/#/games/match3');
  await page.getByRole('button', { name: /简单/ }).click();
  await expect(page.locator('[data-match3-board]')).toBeVisible();
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  await expect(page.getByText('还剩 26 步', { exact: true })).toBeVisible();
  const cellBox = await page.locator('.match3-cell').first().boundingBox();
  expect(cellBox).not.toBeNull();
  expect(cellBox!.width).toBeGreaterThanOrEqual(40);
  // 玻璃星球占格比与托盘阴影（PR A 量化验收）。
  const glass = await page.evaluate(() => {
    const cell = document.querySelector('.match3-cell')!.getBoundingClientRect();
    const orb = document.querySelector('.match3-orb')!.getBoundingClientRect();
    const board = document.querySelector('[data-match3-board]')!;
    return { ratio: orb.width / cell.width, shadow: getComputedStyle(board).boxShadow };
  });
  expect(glass.ratio).toBeGreaterThanOrEqual(0.88);
  expect(glass.shadow).not.toBe('none');
  // 界面氛围层：星光背景点击穿透，不遮棋盘操作。
  const ambience = await page.evaluate(() => {
    const layer = document.querySelector('[data-match3-ambience]')!;
    const board = document.querySelector('[data-match3-board]')!.getBoundingClientRect();
    const center = document.elementFromPoint(board.left + board.width / 2, board.top + board.height / 2);
    return {
      pointerEvents: getComputedStyle(layer).pointerEvents,
      centerIsAmbience: center === layer,
    };
  });
  expect(ambience.pointerEvents).toBe('none');
  expect(ambience.centerIsAmbience).toBe(false);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('match3-playing.png') });

  // 提示后点选两格交换，步数减少、分数增加
  await page.getByRole('button', { name: '提示' }).click();
  const hinted = page.locator('.match3-cell.is-hint');
  await expect(hinted).toHaveCount(2);
  await hinted.nth(0).click();
  await hinted.nth(1).click();
  await expect(page.getByText('还剩 25 步', { exact: true })).toBeVisible({ timeout: 8000 });

  const saved = await page.evaluate(() => localStorage.getItem('starsprout.arcade.progress.v1'));
  expect(saved).toContain('match3');

  await page.reload();
  await expect(page.locator('[data-match3-board]')).toBeVisible();
  await expect(page.getByText('还剩 25 步', { exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('星芽消消乐达标结算可关闭看棋盘，结算清槽', async ({ page }, testInfo) => {
  await seedMatch3(page, 1);
  await page.goto('/#/games/match3');
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  // 点选 (0,2) 与 (1,2) 交换成三连达标
  await page.locator('.match3-cell[data-index="2"]').click();
  await page.locator('.match3-cell[data-index="9"]').click();
  await expect(page.getByText('目标完成啦！')).toBeVisible({ timeout: 12000 });
  // 结算星级：剩余 19/26 步为三星，彩带节点 ≤30 且不挡按钮。
  const stars = page.locator('[data-match3-stars]');
  await expect(stars).toHaveAttribute('data-stars', '3');
  await expect(page.locator('.match3-settle-star.is-lit')).toHaveCount(3);
  await expect(page.getByText('星光满满的一局')).toBeVisible();
  const ribbons = await page.evaluate(() => {
    const nodes = document.querySelectorAll('.match3-settle-ribbon');
    const layer = document.querySelector('.match3-settle-ribbons');
    return { count: nodes.length, pointerEvents: layer ? getComputedStyle(layer).pointerEvents : 'missing' };
  });
  expect(ribbons.count).toBeGreaterThan(0);
  expect(ribbons.count).toBeLessThanOrEqual(30);
  expect(ribbons.pointerEvents).toBe('none');
  await page.screenshot({ path: testInfo.outputPath('match3-settlement.png') });

  const closeBtn = page.getByRole('button', { name: '关闭结算弹窗，查看棋盘' });
  const box = await closeBtn.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  await closeBtn.click();
  await expect(page.locator('.game-overlay-card')).toHaveCount(0);
  await expect(page.locator('[data-match3-board]')).toBeVisible();
  await expect(page.getByRole('button', { name: /查看结算/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const saved = await page.evaluate(() => localStorage.getItem('starsprout.arcade.progress.v1'));
  expect(saved ?? '').not.toContain('match3');
});

test('星芽消消乐拖动成交门槛：轻蹭不成交，拖过三分之一格成交', async ({ page }) => {
  await seedMatch3(page, 99999);
  await page.goto('/#/games/match3');
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  const cell = page.locator('.match3-cell[data-index="2"]');
  const box = await cell.boundingBox();
  expect(box).not.toBeNull();
  const cx = box!.x + box!.width / 2;
  const cy = box!.y + box!.height / 2;
  // 慢速轻蹭 10px（< 32% 格）：弹性回位，不扣步。
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy + 10, { steps: 10 });
  await page.waitForTimeout(250);
  await page.mouse.up();
  await page.waitForTimeout(350);
  await expect(page.getByText('还剩 20 步', { exact: true })).toBeVisible();
  // 拖过门槛成交消除，扣一步。
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy + box!.height * 0.7, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText('还剩 19 步', { exact: true })).toBeVisible({ timeout: 8000 });
  await expectNoHorizontalOverflow(page);
});

test('星芽消消乐消除粒子分层，单波节点不超上限', async ({ page }) => {
  await seedMatch3(page, 99999);
  await page.goto('/#/games/match3');
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  const sampling = page.evaluate(async () => {
    let max = 0;
    const timer = window.setInterval(() => {
      max = Math.max(max, document.querySelectorAll('.match3-particle, .match3-shock').length);
    }, 30);
    await new Promise((resolve) => window.setTimeout(resolve, 2200));
    window.clearInterval(timer);
    return max;
  });
  await page.locator('.match3-cell[data-index="2"]').click();
  await page.locator('.match3-cell[data-index="9"]').click();
  const maxParticles = await sampling;
  expect(maxParticles).toBeGreaterThan(0);
  expect(maxParticles).toBeLessThanOrEqual(64);
  await expect(page.getByText('还剩 19 步', { exact: true })).toBeVisible();
});

test('星芽消消乐动态称赞：中央大字同屏一句、节点上限、点击穿透', async ({ page }, testInfo) => {
  await seedMatch3(page, 99999, true);
  await page.goto('/#/games/match3');
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  await page.locator('.match3-cell[data-index="2"]').click();
  await page.locator('.match3-cell[data-index="9"]').click();
  const praise = page.locator('[data-match3-praise]');
  await expect(praise).toHaveCount(1, { timeout: 8000 });
  const metrics = await page.evaluate(() => {
    const layer = document.querySelector('[data-match3-praise]')!;
    const board = document.querySelector('[data-match3-board]')!.getBoundingClientRect();
    const center = document.elementFromPoint(board.left + board.width / 2, board.top + board.height * 0.42);
    return {
      level: layer.getAttribute('data-level'),
      pointerEvents: getComputedStyle(layer).pointerEvents,
      patternNodes: layer.querySelectorAll(
        '.match3-praise-rays, .match3-praise-ring, .match3-praise-star, .match3-praise-ribbon',
      ).length,
      // 称赞层点击穿透：棋盘中央命中元素不是称赞层本身。
      centerIsPraise: center !== null && layer.contains(center),
      text: layer.querySelector('.match3-praise-text')?.textContent ?? '',
    };
  });
  expect(Number(metrics.level)).toBeGreaterThanOrEqual(2);
  expect(metrics.pointerEvents).toBe('none');
  expect(metrics.patternNodes).toBeLessThanOrEqual(24);
  expect(metrics.centerIsPraise).toBe(false);
  expect(metrics.text.length).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('match3-praise.png') });
  await expect(page.getByText('还剩 19 步', { exact: true })).toBeVisible({ timeout: 8000 });
  // 称赞自动消退，不常驻遮挡。
  await expect(praise).toHaveCount(0, { timeout: 8000 });
  await expectNoHorizontalOverflow(page);
});

test('星芽消消乐称赞语音：一次性入口开启试听，连锁称赞播报', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __spoken: string[]; __cancels: number };
    w.__spoken = [];
    w.__cancels = 0;
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak: (utter: SpeechSynthesisUtterance) => w.__spoken.push(utter.text),
        cancel: () => {
          w.__cancels += 1;
        },
        getVoices: () => [],
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  });
  await seedMatch3(page, 99999, true);
  await page.goto('/#/games/match3');
  await expect(page.locator('.match3-cell')).toHaveCount(49);
  // 默认关：一次性小入口出现，点开启在手势内试听解锁。
  const hint = page.locator('[data-praise-voice-hint]');
  await expect(hint).toBeVisible();
  await page.getByRole('button', { name: '开启称赞语音' }).click();
  await expect(hint).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken))
    .toContain('星星连成线');
  // 触发特殊消除出中称赞，语音播报称赞句且先 cancel 打断。
  await page.locator('.match3-cell[data-index="2"]').click();
  await page.locator('.match3-cell[data-index="9"]').click();
  await expect(page.locator('[data-match3-praise]')).toHaveCount(1, { timeout: 8000 });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.length), {
      timeout: 8000,
    })
    .toBeGreaterThanOrEqual(2);
  const voiceState = await page.evaluate(() => {
    const w = window as unknown as { __spoken: string[]; __cancels: number };
    return { spoken: w.__spoken, cancels: w.__cancels };
  });
  expect(voiceState.spoken.length).toBeGreaterThanOrEqual(2);
  expect(voiceState.cancels).toBeGreaterThanOrEqual(1);
  // 刷新后入口不再弹（已读 + 已开启）。
  await page.reload();
  await expect(page.locator('[data-match3-board]')).toBeVisible();
  await expect(page.locator('[data-praise-voice-hint]')).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});
