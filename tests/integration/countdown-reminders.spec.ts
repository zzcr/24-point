import { expect, test, type Page } from '@playwright/test';

/**
 * 倒计时分级提醒（第三批第 15 项）：
 * 3 分钟极限赛开局为正常档；把进行中对局的已用时改到 125 秒（剩余约 55 秒）
 * 后重进对局页，计时变黄并出现“还剩 1 分钟”；再改到 168 秒（剩余约 12 秒）
 * 后重进，计时变红。tick 节奏（30 秒每 2 秒、10 秒每秒）由单测覆盖。
 * 不用虚拟时钟：计时循环用 performance.now()，page.clock 快进带不动它。
 */

async function completeTutorialGuide(page: Page) {
  // 新用户首次开局会被强制走演示题引导（handleStart 走 startTutorialSession），
  // 做完 3 步引导后 hasSeenMath24Guide 置真，后续才能按所选模式开局。
  await page.goto('/#/');
  await page.getByRole('button', { name: '开始今日首战' }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  const guide = page.locator('.guide-banner');
  await expect(guide).toBeVisible();
  await page.locator('.num-card').first().click();
  await expect(guide).toContainText('第 2 步');
  await page.getByRole('button', { name: '运算符 +' }).click();
  await expect(guide).toContainText('第 3 步');
  await page.locator('.num-card').nth(1).click();
  await expect(guide).toHaveCount(0);
  // 引导完成时 hasSeenMath24Guide 是先写 IndexedDB、写完才改内存（updateSettings
  // 先 await saveSettings 再 patch），慢机子上大厅开局可能赶在它前面，又走
  // 演示题分支开出训练局。等库里的标记落盘再走，后面的极限赛开局才稳。
  await page.evaluate(async () => {
    const openDb = () =>
      new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('star24_cosmos_db');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    const sleep = (msWait: number) => new Promise<void>((resolve) => setTimeout(resolve, msWait));
    const db = await openDb();
    try {
      for (let i = 0; i < 50; i += 1) {
        const seen = await new Promise<boolean>((resolve, reject) => {
          const req = db.transaction('settings', 'readonly').objectStore('settings').get('default');
          req.onsuccess = () => resolve(Boolean((req.result as { hasSeenMath24Guide?: boolean } | undefined)?.hasSeenMath24Guide));
          req.onerror = () => reject(req.error);
        });
        if (seen) return;
        await sleep(200);
      }
      throw new Error('hasSeenMath24Guide 未在 10 秒内落盘');
    } finally {
      db.close();
    }
  });
  // 库落盘 ≠ 内存落定：大厅开局读的是内存里的标记。等内存也为 true 再走。
  let memSeen = false;
  for (let i = 0; i < 50; i += 1) {
    const mem = await readMemoryGuide(page);
    if (mem.memGuide === true) {
      memSeen = true;
      break;
    }
    await page.waitForTimeout(200);
  }
  if (!memSeen) {
    // 10 秒内内存仍为 false（CI 上已复现的库/内存脱节）：内存状态被某个环节
    // 钉在了 false，靠重试开局救不回来——整页重进一次。此时库已确认落盘，
    // 重新水合必然读到 true，内存随之落定。注意与之前被废弃的 reload 方案的
    // 区别：那次是在落盘前重进，水合读到旧值反而更糟；这里只在确认落盘、
    // 且内存超时未落定时才重进。
    await page.reload();
    for (let i = 0; i < 75; i += 1) {
      const mem = await readMemoryGuide(page);
      if (mem.ready === true && mem.memGuide === true) {
        memSeen = true;
        break;
      }
      await page.waitForTimeout(200);
    }
  }
  if (!memSeen) {
    const mem = await readMemoryGuide(page);
    throw new Error(
      `引导标记库里已落盘但内存未落定，重进后仍为 false：` +
        `memGuide=${mem.memGuide} ready=${mem.ready} memSession=${mem.memSession}`,
    );
  }
}

/**
 * 读内存里的引导标记（Pinia 内省探针，仅测试用）：
 * 库里 hasSeenMath24Guide 为 true 时，内存里也必须为 true，大厅开局
 * 才走正常分支。CI 上已复现库 true、内存 false、连开四次训练局；
 * 本地（含 6 倍 CPU 节流）复现不出，内存与库落差为 0、无整页重载。
 * 所以这里不等“库落盘”就走，而是等“内存落定”再走。
 */
async function readMemoryGuide(page: Page) {
  return page.evaluate(() => {
    const app = (
      document.querySelector('#app') as unknown as {
        __vue_app__?: { config: { globalProperties: Record<string, unknown> } };
      }
    )?.__vue_app__;
    const pinia = app?.config.globalProperties.$pinia as
      | {
          _s?: Map<string, Record<string, unknown>>;
          state?: { value?: Record<string, Record<string, unknown>> };
        }
      | undefined;
    const store = (pinia?._s?.get('math24') ?? pinia?.state?.value?.['math24'] ?? null) as Record<
      string,
      unknown
    > | null;
    const settings = store?.['settings'] as { hasSeenMath24Guide?: boolean } | undefined;
    const session = store?.['activeSession'] as { mode?: string; variant?: string } | null | undefined;
    return {
      ready: (store?.['ready'] as boolean | undefined) ?? null,
      memGuide: settings?.hasSeenMath24Guide ?? null,
      memSelectedMode: (store?.['selectedMode'] as string | undefined) ?? null,
      memSession: session ? `${session.mode}/${session.variant}` : null,
    };
  });
}

/** 读库里对局/设置/档案（startBlitz 验局用）。 */
async function readDbState(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('star24_cosmos_db');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      const read = <T>(store: string, key: string) =>
        new Promise<T | undefined>((resolve, reject) => {
          const req = db.transaction(store, 'readonly').objectStore(store).get(key);
          req.onsuccess = () => resolve(req.result as T | undefined);
          req.onerror = () => reject(req.error);
        });
      const session = await read<{ mode?: string; variant?: string }>('active_session', 'current');
      const settings = await read<{ hasSeenMath24Guide?: boolean }>('settings', 'default');
      const profile = await read<{ totalSolved?: number }>('profile', 'default');
      return {
        mode: `${session?.mode ?? ''}/${session?.variant ?? ''}`,
        hasSeenGuide: settings?.hasSeenMath24Guide ?? null,
        totalSolved: profile?.totalSolved ?? null,
      };
    } finally {
      db.close();
    }
  });
}

async function startBlitz(page: Page) {
  await completeTutorialGuide(page);
  // 正常只开一次；但 updateSettings 是先写库后改内存，极慢的机子上大厅开局
  // 可能赶在引导标记进内存之前，又走演示题分支开出训练局（CI 上已复现）。
  // 开完先验一下库里的对局真是速算赛，不是就重开——最多重试 4 次兜底。
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page.goto('/#/math24');
    await expect(page.getByRole('button', { name: /试一题/ }).first()).toBeVisible();
    await page.getByRole('button', { name: /上手 · .*，点击选择模式/ }).click();
    // 模式卡用类选择器精确定位，不用角色名“银河速算赛”：开始按钮文案里也含
    // 这个名字（开启「上手」银河速算赛），上一次开局若把 selectedMode 留在
    // competition，角色名会同时命中模式卡和开始按钮（strict mode violation）。
    // setMode 是赋值不是切换，已选中时再点一次无害；点完确认选中态再往下走。
    const compCard = page.locator('.launch-mode-card.comp');
    await compCard.click();
    await expect(compCard).toHaveClass(/selected/);
    // 诊断（CI 上两次开出训练局）：记下点完模式后 DOM 里的选中态与开始按钮文案，
    // 失败时一起抛出来，看看到底是模式没选上，还是选上了却开了训练局。
    const modeDiag = await page.evaluate(() => {
      const comp = document.querySelector('.launch-mode-card.comp');
      const train = document.querySelector('.launch-mode-card:not(.comp)');
      const startBtn = [...document.querySelectorAll('button')].find((b) =>
        /开启.*银河速算赛|进入.*星际训练营/.test(b.textContent ?? ''),
      );
      return {
        compSelected: comp?.classList.contains('selected') ?? null,
        trainSelected: train?.classList.contains('selected') ?? null,
        startBtnText: (startBtn?.textContent ?? '').trim(),
      };
    });
    await page.getByRole('button', { name: '3 分钟极限冲刺' }).click();
    const blitzPill = page.locator('.launch-variant-pill', { hasText: '3 分钟极限冲刺' });
    await expect(blitzPill).toHaveClass(/active/);
    await page.getByRole('button', { name: /开启「上手」银河速算赛/ }).click();
    await expect(page).toHaveURL(/#\/math24\/play$/);
    // 新证据（run 48715899375 第一轮）：内存全对（memGuide/memSelectedMode/
    // memSession 都是速算赛），库里对局仍是旧的 training/mission——对局在
    // 内存里建好了，库里那条记录还没跟上。单次读库会把“写库滞后”误判成
    // “开错了局”而重开整个流程。开局后先轮询库记录直到读到速算赛（最长
    // 10 秒），读到了再往下走；超时仍是旧值才走重开流程。
    let state = await readDbState(page);
    for (let i = 0; i < 50 && state.mode !== 'competition/blitz'; i += 1) {
      await page.waitForTimeout(200);
      state = await readDbState(page);
    }
    const mem = await readMemoryGuide(page);
    const mode = state.mode;
    if (mode === 'competition/blitz') break;
    if (attempt === 3) {
      throw new Error(
        `极限赛开局四次都不是速算赛，库里对局是 ${mode}；` +
          `hasSeenGuide=${state.hasSeenGuide} totalSolved=${state.totalSolved}；` +
          `内存：memGuide=${mem.memGuide} memSelectedMode=${mem.memSelectedMode} memSession=${mem.memSession}；` +
          `点模式后 DOM：compSelected=${modeDiag.compSelected} trainSelected=${modeDiag.trainSelected} ` +
          `startBtn=${JSON.stringify(modeDiag.startBtnText)}`,
      );
    }
  }
  await expect(page.locator('.focus-timer-pill')).toBeVisible();
}

/** 离开对局页（路由守卫暂停并落盘一次），再改 IndexedDB 里的已用时并整页重进。 */
async function reenterWithElapsed(page: Page, elapsedMs: number) {
  const origin = page.url().split('#')[0];
  await page.goto('/#/math24');
  await expect(page).toHaveURL(/#\/math24$/);
  // 守卫的暂停存档是 fire-and-forget：先轮询等它落盘（status 变 paused）。
  await page.evaluate(async () => {
    const openDb = () =>
      new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('star24_cosmos_db');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    const readSession = (db: IDBDatabase) =>
      new Promise<{ status: string }>((resolve, reject) => {
        const req = db.transaction('active_session', 'readonly').objectStore('active_session').get('current');
        req.onsuccess = () => resolve(req.result as { status: string });
        req.onerror = () => reject(req.error);
      });
    const sleep = (msWait: number) => new Promise<void>((resolve) => setTimeout(resolve, msWait));
    const db = await openDb();
    try {
      for (let i = 0; i < 50; i += 1) {
        const session = await readSession(db);
        if (session?.status === 'paused') break;
        await sleep(200);
      }
    } finally {
      db.close();
    }
  });
  // 先切到同源静态页再改库：直接整页重进的话，旧页面的 pagehide 会把内存里
  // 的旧已用时同步刷回库里，覆盖我们的改动（CI 慢机子上必现）。静态页不跑
  // 应用代码，改完再进对局页就不会再有人覆盖。
  await page.goto(`${origin}favicon.svg`);
  const storedElapsed = await page.evaluate(async (ms) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('star24_cosmos_db');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('active_session', 'readwrite');
        const store = tx.objectStore('active_session');
        const getReq = store.get('current');
        getReq.onsuccess = () => {
          const session = getReq.result as { totalElapsedMs: number; questionElapsedMs: number; updatedAt: number };
          session.totalElapsedMs = ms;
          session.questionElapsedMs = 0;
          session.updatedAt = Date.now();
          store.put(session);
          resolve();
        };
        getReq.onerror = () => reject(getReq.error);
        tx.onerror = () => reject(tx.error);
      });
      const after = await new Promise<{ totalElapsedMs: number }>((resolve, reject) => {
        const req = db.transaction('active_session', 'readonly').objectStore('active_session').get('current');
        req.onsuccess = () => resolve(req.result as { totalElapsedMs: number });
        req.onerror = () => reject(req.error);
      });
      return after.totalElapsedMs;
    } finally {
      db.close();
    }
  }, elapsedMs);
  expect(storedElapsed).toBe(elapsedMs);
  await page.goto(`${origin}?fresh=1#/math24/play`);
  await expect(page).toHaveURL(/#\/math24\/play$/);
  // 整页重进要等应用启动 + IndexedDB 水合，并行跑测试时机子很慢时尤其久。
  await expect(page.locator('.focus-timer-pill')).toBeVisible({ timeout: 15_000 });
}

test('blitz countdown turns yellow near 60s left and red near 15s', async ({ page }, testInfo) => {
  // 两次整页重进 + 水合，并行跑时机子慢，默认 30 秒预算不够。
  // 内存落定门（最长 10 秒）+ 重进恢复（最长 15 秒）+ 每轮开局后库记录
  // 轮询（最长 10 秒 × 4 次）只在病态分支走，预算放宽到 120 秒兜底。
  test.setTimeout(120_000);
  await startBlitz(page);

  const timer = page.locator('.focus-timer-pill');
  await expect(timer).toHaveText(/0[23]:[0-5]\d/);
  await expect(timer).not.toHaveClass(/warning/);
  await expect(timer).not.toHaveClass(/urgent/);
  await expect(page.locator('.timer-hint')).toHaveCount(0);

  // 剩余约 55 秒：变黄 +“还剩 1 分钟”。
  await reenterWithElapsed(page, 125_000);
  await expect(timer).toHaveText(/00:5\d/);
  await expect(timer).toHaveClass(/warning/);
  await expect(timer).not.toHaveClass(/urgent/);
  await expect(page.locator('.timer-hint')).toHaveText('还剩 1 分钟');
  await page.screenshot({ path: testInfo.outputPath('countdown-warning.png') });

  // 剩余约 12 秒：变红 + 脉冲，提示文案收起。
  await reenterWithElapsed(page, 168_000);
  await expect(timer).toHaveText(/00:1\d/);
  await expect(timer).toHaveClass(/urgent/);
  await expect(page.locator('.timer-hint')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('countdown-urgent.png') });
});

test('training without a time limit never shows countdown warnings', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.portal-today-hero')).toBeVisible();
  await page.getByRole('button', { name: /每日一题/ }).click();
  await expect(page).toHaveURL(/#\/math24\/play$/);
  const timer = page.locator('.focus-timer-pill');
  await expect(timer).toBeVisible();
  await expect(timer).not.toHaveClass(/warning/);
  await expect(timer).not.toHaveClass(/urgent/);
  await expect(page.locator('.timer-hint')).toHaveCount(0);
});
