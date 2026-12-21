import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * 等目标元素可稳定点击：与它相关的有限次动画全部结束，且位置连续多帧不变。
 * 页面切换/面板入场动画未结束时就点，慢机器上点击派发会跨越动画帧，
 * Playwright 报 element is not stable 后重试，导航已发生时目标被卸载，
 * locator 再也找不到元素，最终 30s 超时（world 用例本地 9/15 复现，
 * 失败截图里 quiz 其实已经开始）。无限循环的环境动画不算在内。
 */
async function waitForStableClickTarget(page: Page, selector: string): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __stableClickSignature?: string; __stableClickFrames?: number };
    delete w.__stableClickSignature;
    delete w.__stableClickFrames;
  });
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const running = document.getAnimations().some((animation) => {
        if (animation.playState !== 'running') return false;
        if (!(animation.effect instanceof KeyframeEffect)) return false;
        if (animation.effect.getTiming().iterations === Infinity) return false;
        const target = animation.effect.target;
        return target instanceof Element && (el.contains(target) || target.contains(el));
      });
      const rect = el.getBoundingClientRect();
      const signature = [rect.x, rect.y, rect.width, rect.height].map((value) => Math.round(value * 10) / 10).join('/');
      const w = window as unknown as { __stableClickSignature?: string; __stableClickFrames?: number };
      if (!running && w.__stableClickSignature === signature) {
        w.__stableClickFrames = (w.__stableClickFrames ?? 0) + 1;
      } else {
        w.__stableClickSignature = signature;
        w.__stableClickFrames = 0;
      }
      return (w.__stableClickFrames ?? 0) >= 5;
    },
    selector,
    { timeout: 15000 },
  );
}

/**
 * 点击会触发导航/面板切换、目标随即被卸载的按钮：点击派发若跨越卸载帧，
 * Playwright 会判定 element was detached 并重试整个 click，而目标已不存在，
 * 重试到超时——哪怕导航其实已经成功。把 click 与「到达目标状态」竞速，
 * 任一先到即继续，后续仍用原断言核对最终状态，点击没真正落地时断言照样红。
 */
async function clickAndWaitForState(clickTarget: Locator, arrived: () => Promise<unknown>): Promise<void> {
  await Promise.race([clickTarget.click({ timeout: 15000 }).catch(() => undefined), arrived().catch(() => undefined)]);
}

/**
 * 第 18 项首屏减负回归：题库按模块懒加载后，进模块时必须能正常加载；
 * 三张大图走 WebP + srcset；其余图片 lazy。
 * 注意：截图路径一律用 testInfo.outputPath(...)，不写死本机绝对路径。
 */
test('lazy modules load on entry: science / world / cosmos / puzzles', async ({ page }) => {
  await page.goto('/#/');

  await page.locator('.portal-tile', { hasText: '地理' }).click();
  await expect(page).toHaveURL(/#\/subjects\/geography/);
  await page.locator('.subject-module-card', { hasText: '地球课堂' }).click();
  await expect(page).toHaveURL(/#\/science/);
  await expect(page.getByRole('heading', { name: '地球课堂', exact: true })).toBeVisible();
  // 进赛题集后档位真实可见：题库进模块时已加载，不是空占位。
  await page.getByRole('button', { name: '天文赛题集（训练/比赛）', exact: true }).click();
  await expect(page.getByText('天文启蒙').first()).toBeVisible();
  await expect(page.getByText('天文大师').first()).toBeVisible();

  await page.goto('/#/world');
  await expect(page.getByRole('heading', { name: '世界之最', exact: true })).toBeVisible();
  // 默认选中珠峰：聚光主图应为 WebP 800w 变体。
  const spotlight = page.locator('.world-spotlight-img');
  await expect(spotlight).toBeVisible();
  await expect(spotlight).toHaveAttribute('src', /everest-800\.webp$/);
  await expect(spotlight).toHaveAttribute('srcset', /everest-400\.webp 400w, .*everest-800\.webp 800w/);
  await expect(spotlight).toHaveAttribute('loading', 'eager');
  // 卡片缩略图懒加载。
  await expect(page.locator('.world-card-thumb').first()).toHaveAttribute('loading', 'lazy');

  await page.goto('/#/cosmos');
  await expect(page.getByRole('heading', { name: '宇宙科普', exact: true })).toBeVisible();
  await expect(page.getByText(/宇宙之最赛题集 · \d+ 道分级赛题/)).toBeVisible();

  await page.goto('/#/puzzles');
  await expect(page.getByRole('heading', { name: '思维动画馆' })).toBeVisible();
  await expect(page.getByTestId('puzzle-grade-isolation')).toContainText('22 题');
});

test('home load does not fetch lazy content chunks until a module is entered', async ({ page }) => {
  const lazyChunk = /(?:bank|questions|extremes|solarBodies|figures|earth|world|cosmos)-[^/]*\.js$/;
  const fetchedJs: string[] = [];
  page.on('response', (response) => {
    const url = response.url();
    if (url.endsWith('.js')) fetchedJs.push(url);
  });

  await page.goto('/#/');
  await expect(page.locator('.portal-tile', { hasText: '数学' })).toBeVisible();
  // 首屏阶段（idle 预取 900ms 后才开始）懒分包不应出现；idle 后预热栏目是新策略。
  expect(fetchedJs.filter((url) => lazyChunk.test(url))).toEqual([]);

  // 进地理 → 地球课堂后科学题库分包才加载。
  await page.locator('.portal-tile', { hasText: '地理' }).click();
  await expect(page).toHaveURL(/#\/subjects\/geography/);
  await page.locator('.subject-module-card', { hasText: '地球课堂' }).click();
  await expect(page).toHaveURL(/#\/science/);
  await expect(page.getByRole('heading', { name: '地球课堂', exact: true })).toBeVisible();
  expect(fetchedJs.filter((url) => lazyChunk.test(url)).length).toBeGreaterThan(0);
});

test('world module lazy-loads its quiz bank when starting a quiz', async ({ page }) => {
  await page.goto('/#/world');
  await expect(page.getByRole('heading', { name: '世界之最', exact: true })).toBeVisible();
  // 进赛题集再开始一局：题库必须在进 quiz 页时已就绪。
  // 三次点击都等真实状态：面板切换/入场动画结束、位置稳定后再点，
  // 触发导航的点击与到达状态竞速，避免 detached 重试把已成功的导航拖到超时。
  const tierChip = page.getByRole('radio', { name: /入门启蒙/ });
  await clickAndWaitForState(page.getByRole('button', { name: '进入地理赛题集' }), () =>
    expect(tierChip).toBeVisible({ timeout: 15000 }),
  );
  await expect(tierChip).toBeVisible();
  await waitForStableClickTarget(page, '.quiz-tier-chip');
  await tierChip.click();
  await expect(tierChip).toHaveAttribute('aria-checked', 'true');
  await waitForStableClickTarget(page, '.quiz-start-btn');
  await clickAndWaitForState(page.getByRole('button', { name: /进入「入门启蒙」地理训练营/ }), () =>
    page.waitForURL(/#\/world\/quiz/, { timeout: 15000 }),
  );
  await expect(page).toHaveURL(/#\/world\/quiz/);
  await expect(page.getByText(/第 1\s*\/\s*\d+ 题/)).toBeVisible();
});
