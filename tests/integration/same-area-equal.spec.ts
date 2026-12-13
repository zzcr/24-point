import { expect, test } from '@playwright/test';

// 同区域按钮等大：思维思考坞三钮等分等高（含换个数字），
// 引导坞图标钮 44、进度段热区 44 高。
for (const vp of [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
]) {
  test.describe(`same area equal ${vp.width}`, () => {
    test.use({ viewport: vp });

    test('think dock three buttons equal size, CTA 44', async ({ page }) => {
      await page.goto('/#/puzzles/g3-chicken');
      await expect(page.locator('.focus-think-dock')).toBeVisible();
      const sizes = await page.evaluate(() => {
        const btns = Array.from(
          document.querySelectorAll('.focus-think-dock .focus-feedback-actions button'),
        );
        return btns.map((el) => {
          const r = el.getBoundingClientRect();
          return { text: (el.textContent || '').trim(), w: Math.round(r.width), h: Math.round(r.height) };
        });
      });
      expect(sizes).toHaveLength(4);
      const [variant, scaffold, step, cta] = sizes;
      expect(variant!.text).toContain('换个数字');
      for (const s of [variant!, scaffold!, step!]) {
        expect(s.h).toBe(44);
        expect(Math.abs(s.w - variant!.w)).toBeLessThanOrEqual(1);
      }
      expect(cta!.h).toBe(44);
      expect(cta!.w).toBeGreaterThan(variant!.w);
      const overflow = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
      }));
      expect(overflow.scrollW).toBeLessThanOrEqual(overflow.innerW);
    });

    test('guided dock ctrl buttons 44 and step dots hot area 44', async ({ page }) => {
      await page.goto('/#/puzzles/g3-chicken');
      await page.getByRole('button', { name: /一步步看/ }).click();
      await expect(page.locator('.mini-player-bar')).toBeVisible();
      const m = await page.evaluate(() => {
        const ctrls = Array.from(document.querySelectorAll('.mini-player-bar .mini-ctrl-btn')).map((el) => {
          const r = el.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height) };
        });
        const play = document.querySelector('.mini-play-btn')!.getBoundingClientRect();
        const dot = document.querySelector('.mini-step-dot')!.getBoundingClientRect();
        return { ctrls, playH: Math.round(play.height), dotH: Math.round(dot.height) };
      });
      expect(m.ctrls.length).toBeGreaterThanOrEqual(2);
      for (const c of m.ctrls) {
        expect(c.w).toBe(44);
        expect(c.h).toBe(44);
      }
      expect(m.playH).toBe(44);
      expect(m.dotH).toBe(44);
    });
  });
}
