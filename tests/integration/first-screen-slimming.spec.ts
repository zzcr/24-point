import { expect, test } from '@playwright/test';

/**
 * 第 18 项首屏减负回归：题库按模块懒加载后，进模块时必须能正常加载；
 * 三张大图走 WebP + srcset；其余图片 lazy。
 * 注意：截图路径一律用 testInfo.outputPath(...)，不写死本机绝对路径。
 */
test('lazy modules load on entry: science / world / cosmos / puzzles', async ({ page }) => {
  await page.goto('/#/');

  await page.locator('.portal-tile', { hasText: '地球课堂' }).click();
  await expect(page).toHaveURL(/#\/science/);
  await expect(page.getByRole('heading', { name: /地球课堂 · 3D 实验室与天文赛题集/ })).toBeVisible();
  // 进赛题集后档位真实可见：题库进模块时已加载，不是空占位。
  await page.getByRole('button', { name: '天文赛题集（训练/比赛）', exact: true }).click();
  await expect(page.getByText('天文启蒙').first()).toBeVisible();
  await expect(page.getByText('天文大师').first()).toBeVisible();

  await page.goto('/#/world');
  await expect(page.getByRole('heading', { name: /世界之最 · 3D 地理探险与赛题集/ })).toBeVisible();
  // 默认选中珠峰：聚光主图应为 WebP 800w 变体。
  const spotlight = page.locator('.world-spotlight-img');
  await expect(spotlight).toBeVisible();
  await expect(spotlight).toHaveAttribute('src', /everest-800\.webp$/);
  await expect(spotlight).toHaveAttribute('srcset', /everest-400\.webp 400w, .*everest-800\.webp 800w/);
  await expect(spotlight).toHaveAttribute('loading', 'eager');
  // 卡片缩略图懒加载。
  await expect(page.locator('.world-card-thumb').first()).toHaveAttribute('loading', 'lazy');

  await page.goto('/#/cosmos');
  await expect(page.getByRole('heading', { name: /宇宙科普馆 · 八大行星、银河系与黑洞/ })).toBeVisible();
  await expect(page.getByText(/宇宙之最赛题集 · \d+ 道分级赛题/)).toBeVisible();

  await page.goto('/#/puzzles');
  await expect(page.getByRole('heading', { name: '思维动画馆' })).toBeVisible();
  await expect(page.getByText(/共 \d+ 题/).first()).toBeVisible();
});

test('home load does not fetch lazy content chunks until a module is entered', async ({ page }) => {
  const lazyChunk = /(?:bank|questions|extremes|solarBodies|figures)-[^/]*\.js$/;
  const fetchedJs: string[] = [];
  page.on('response', (response) => {
    const url = response.url();
    if (url.endsWith('.js')) fetchedJs.push(url);
  });

  await page.goto('/#/');
  await expect(page.getByRole('button', { name: '速算 24 点' })).toBeVisible();
  // 等空闲预取跑完（900ms 后开始）：懒分包仍不应出现。
  await page.waitForTimeout(3000);
  expect(fetchedJs.filter((url) => lazyChunk.test(url))).toEqual([]);

  // 进地球课堂后科学题库分包才加载。
  await page.locator('.portal-tile', { hasText: '地球课堂' }).click();
  await expect(page.getByRole('heading', { name: /地球课堂 · 3D 实验室与天文赛题集/ })).toBeVisible();
  expect(fetchedJs.filter((url) => lazyChunk.test(url)).length).toBeGreaterThan(0);
});

test('world module lazy-loads its quiz bank when starting a quiz', async ({ page }) => {
  await page.goto('/#/world');
  await expect(page.getByRole('heading', { name: /世界之最 · 3D 地理探险与赛题集/ })).toBeVisible();
  // 进赛题集再开始一局：题库必须在进 quiz 页时已就绪。
  await page.getByRole('button', { name: '进入地理赛题集' }).click();
  await page.getByRole('button', { name: /入门启蒙/ }).first().click();
  await page.getByRole('button', { name: /进入「入门启蒙」地理训练营/ }).click();
  await expect(page).toHaveURL(/#\/world\/quiz/);
  await expect(page.getByText(/第 1\s*\/\s*\d+ 题/)).toBeVisible();
});
