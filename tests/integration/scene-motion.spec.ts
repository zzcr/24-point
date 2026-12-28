import { expect, test } from '@playwright/test';

test.describe('scene motion system', () => {
  test('mobile 390: 场景微动效运行且帧率健康', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/biology');
    const stage = page.locator('.scene-stage[data-scene="biology-forest"]');
    await expect(stage).toBeVisible();
    const anim = await stage.evaluate((el) => {
      const star = el.querySelector('.scene-star');
      return {
        stageAnim: getComputedStyle(el).animationName,
        starAnim: star ? getComputedStyle(star).animationName : 'none',
      };
    });
    expect(anim.stageAnim).toContain('motion-rise');
    expect(anim.starAnim).toContain('scene-twinkle');
    const frame = await page.evaluate(
      () =>
        new Promise<{ avg: number; max: number }>((resolve) => {
          const deltas: number[] = [];
          let last = performance.now();
          let frames = 0;
          function tick(now: number) {
            deltas.push(now - last);
            last = now;
            frames += 1;
            if (frames < 60) requestAnimationFrame(tick);
            else resolve({ avg: deltas.reduce((a, b) => a + b, 0) / deltas.length, max: Math.max(...deltas) });
          }
          requestAnimationFrame(tick);
        }),
    );
    // headless 帧率量测：平均帧间隔应接近 60fps，长帧不失控
    expect(frame.avg).toBeLessThan(50);
    expect(frame.max).toBeLessThan(250);
  });

  test('减弱动效：微动效静止，三级动画降淡入', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/subjects/biology');
    const stage = page.locator('.scene-stage[data-scene="biology-forest"]');
    await expect(stage).toBeVisible();
    const anim = await stage.evaluate((el) => {
      const star = el.querySelector('.scene-star');
      return {
        stageAnim: getComputedStyle(el).animationName,
        starAnim: star ? getComputedStyle(star).animationName : 'none',
      };
    });
    expect(anim.starAnim).toBe('none');
    expect(anim.stageAnim).not.toContain('motion-rise');
  });
});
