import { expect, test } from '@playwright/test';

// 头部统一：全站顶栏与专注页顶栏按钮 44px 同排等高，头部高度不超预算。
async function measure(page: import('@playwright/test').Page, headerSel: string, btnSel: string) {
  return page.evaluate(
    ([h, b]) => {
      const header = document.querySelector(h);
      const btns = Array.from(document.querySelectorAll(b)).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      return {
        headerH: header ? header.getBoundingClientRect().height : 0,
        sizes: btns.map((el) => {
          const r = el.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height) };
        }),
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        scrollX: window.scrollX,
      };
    },
    [headerSel, btnSel] as const,
  );
}

for (const vp of [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
]) {
  test.describe(`header unify ${vp.width}`, () => {
    test.use({ viewport: vp });

    test('home top header buttons 44 and height budget', async ({ page }) => {
      await page.goto('/#/');
      await expect(page.locator('.top-header')).toBeVisible();
      const m = await measure(
        page,
        '.top-header',
        '.mobile-top-right .icon-btn, .mobile-top-right .profile-chip, .mobile-menu-toggle, .brand-btn',
      );
      expect(m.sizes.length).toBe(4);
      for (const s of m.sizes) expect(s.h).toBeGreaterThanOrEqual(44);
      // 设置、头像、菜单 3 个图标钮宽 44（brand 宽按内容）
      expect(m.sizes.filter((s) => s.w === 44).length).toBeGreaterThanOrEqual(3);
      expect(m.headerH).toBeLessThanOrEqual(68);
      expect(m.scrollW).toBeLessThanOrEqual(m.innerW);
      expect(m.scrollX).toBe(0);
    });

    test('game focus topbar buttons 44 equal height', async ({ page }) => {
      await page.goto('/#/games/2048');
      await expect(page.locator('.focus-topbar')).toBeVisible();
      const m = await measure(page, '.focus-topbar', '.focus-topbar .focus-topbar-btn');
      expect(m.sizes).toHaveLength(2);
      for (const s of m.sizes) {
        expect(s.h).toBe(44);
        expect(s.w).toBe(44);
      }
      expect(m.headerH).toBeLessThanOrEqual(124);
      expect(m.scrollW).toBeLessThanOrEqual(m.innerW);
    });

    test('puzzle focus topbar buttons 44 equal height', async ({ page }) => {
      await page.goto('/#/puzzles/g3-chicken');
      await expect(page.locator('.focus-topbar')).toBeVisible();
      const m = await measure(page, '.focus-topbar', '.focus-topbar .focus-topbar-btn');
      expect(m.sizes.length).toBeGreaterThanOrEqual(5);
      for (const s of m.sizes) expect(s.h).toBe(44);
      expect(m.headerH).toBeLessThanOrEqual(124);
      expect(m.scrollW).toBeLessThanOrEqual(m.innerW);
    });
  });
}

test.describe('game header no overlap 390', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const id of ['falling', '2048', 'match3']) {
    test(`${id} header elements do not overlap`, async ({ page }) => {
      await page.goto(`/#/games/${id}`);
      await expect(page.locator('.game-play-topbar')).toBeVisible();
      const overlaps = await page.evaluate(() => {
        const els = Array.from(
          document.querySelectorAll('.game-play-topbar .focus-topbar-btn, .game-play-topbar .game-hud-chip'),
        ).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
        const bad: string[] = [];
        for (let i = 0; i < els.length; i++) {
          for (let j = i + 1; j < els.length; j++) {
            const a = els[i]!.getBoundingClientRect();
            const b = els[j]!.getBoundingClientRect();
            if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) {
              bad.push(`${els[i]!.className} x ${els[j]!.className}`);
            }
          }
        }
        return bad;
      });
      expect(overlaps).toEqual([]);
    });
  }
});
