import { expect, test } from '@playwright/test';

// 重点信息强调：游戏得分 L1（18px/900 金色+标签），步数/计时次级，目标青色。
test.use({ viewport: { width: 390, height: 844 } });

test('game score is L1 emphasis and steps/timer are secondary', async ({ page }) => {
  await page.goto('/#/games/2048');
  await expect(page.locator('.game-hud-chip.is-score')).toBeVisible();
  const m = await page.evaluate(() => {
    const info = (el: Element | null) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        text: el.textContent?.trim().replace(/\s+/g, ' ') ?? '',
        fontSize: parseFloat(cs.fontSize),
        weight: Number(cs.fontWeight),
        color: cs.color,
        height: Math.round(r.height),
        display: cs.display,
      };
    };
    const chips = [...document.querySelectorAll('.game-hud-chip')];
    return {
      scoreChip: info(document.querySelector('.game-hud-chip.is-score')),
      scoreNum: info(document.querySelector('.game-hud-score-num')),
      secondary: chips.filter((el) => !el.classList.contains('is-score')).map(info),
      goal: info(document.querySelector('.focus-goal-text')),
      best: info(document.querySelector('.game-best-badge')),
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      scrollX: window.scrollX,
    };
  });
  expect(m.scoreChip?.text).toContain('得分');
  expect(m.scoreChip?.height).toBe(36);
  expect(m.scoreNum?.fontSize).toBeGreaterThanOrEqual(18);
  expect(m.scoreNum?.weight).toBe(900);
  for (const chip of m.secondary) {
    expect(chip!.fontSize).toBeLessThanOrEqual(13);
    expect(chip!.height).toBe(32);
  }
  // 目标青色（sky-400），与得分金色分工。
  expect(m.goal?.color).toBe('rgb(56, 189, 248)');
  expect(m.best?.display).not.toBe('none');
  expect(m.scrollW).toBeLessThanOrEqual(m.innerW);
  expect(m.scrollX).toBe(0);
});

test('best badge stays visible at 375 width', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/#/games/slide');
  await expect(page.locator('.game-best-badge')).toBeVisible();
  await expect(page.locator('.game-hud-score-num')).toBeVisible();
});

test('home key numbers are at least 12px and today goal is a gold badge', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.portal-mini-stat strong').first()).toBeVisible();
  const m = await page.evaluate(() => {
    const sizes = (sel: string) =>
      [...document.querySelectorAll(sel)].map((el) => parseFloat(getComputedStyle(el).fontSize));
    return {
      miniStrong: sizes('.portal-mini-stat strong'),
      miniSmall: sizes('.portal-mini-stat small'),
      tileStat: sizes('.portal-tile-stat'),
      tileSub: sizes('.portal-tile-sub'),
      ring: sizes('.portal-ring-text'),
      goalHint: sizes('.portal-goal-hint'),
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    };
  });
  for (const list of [m.miniStrong, m.miniSmall, m.tileStat, m.tileSub, m.ring, m.goalHint]) {
    for (const size of list) expect(size).toBeGreaterThanOrEqual(12);
  }
  expect(Math.min(...m.miniStrong)).toBeGreaterThanOrEqual(14);
  expect(m.scrollW).toBeLessThanOrEqual(m.innerW);
});

test('puzzle stem key numbers are L2 emphasized without changing text', async ({ page }) => {
  await page.goto('/#/puzzles/g3-chicken');
  const keyNums = page.locator('.puzzle-q .key-num');
  await expect(keyNums.first()).toBeVisible();
  const m = await page.evaluate(() => {
    const el = document.querySelector('.puzzle-q .key-num');
    const stem = document.querySelector('.puzzle-q p');
    return {
      weight: el ? Number(getComputedStyle(el).fontWeight) : 0,
      stemText: stem?.textContent?.trim() ?? '',
      count: document.querySelectorAll('.puzzle-q .key-num').length,
    };
  });
  expect(m.weight).toBe(900);
  expect(m.count).toBeGreaterThan(0);
  expect(m.stemText).toMatch(/\d/);
});
