import type { AppState } from '../../application/gameStore';
import { ACHIEVEMENT_DEFS } from '../../core/game/achievements';
import { DIFFICULTY_LIST, DIFFICULTY_MAP } from '../../core/math/difficulty';
import { escapeHtml, formatClock, formatShortSec, renderPlanetSvg } from './icons';

export function renderSummaryView(state: AppState): string {
  const record = state.lastCompletedSession;
  if (!record) return '';

  const cfg = DIFFICULTY_MAP[record.difficulty];
  const accuracy = Math.round((record.solvedCount / Math.max(1, record.totalQuestions)) * 100);
  const starsHtml = '⭐'.repeat(record.starsEarned) + '☆'.repeat(3 - record.starsEarned);

  const nextDiffIndex = DIFFICULTY_LIST.findIndex((d) => d.id === record.difficulty) + 1;
  const nextDiff = DIFFICULTY_LIST[nextDiffIndex] ?? null;

  const newBadgesHtml =
    state.newlyUnlockedAchievementIds.length > 0
      ? `
        <div class="glass-panel" style="border-color:var(--accent-gold);background:rgba(251,191,36,0.12);">
          <h3 style="font-size:1rem;font-weight:900;color:#fde047;margin-bottom:10px;">🏅 本局新解锁宇宙勋章！</h3>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            ${state.newlyUnlockedAchievementIds
              .map((id) => {
                const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
                if (!def) return '';
                return `<span class="step-chip" style="background:rgba(251,191,36,0.2);border-color:#fde047;color:#fff;">${def.icon} ${def.title}</span>`;
              })
              .join('')}
          </div>
        </div>
      `
      : '';

  const breakdownHtml = record.results
    .map((r, idx) => {
      const badge =
        r.outcome === 'solved'
          ? `<span style="color:#34d399;font-weight:900;">✓ +${r.pointsEarned}分</span>`
          : r.outcome === 'timeout'
            ? `<span style="color:#fb7185;font-weight:900;">⏳ 超时</span>`
            : `<span style="color:#fb923c;font-weight:900;">⏭️ 跳过</span>`;
      return `
        <div class="list-row">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span style="font-weight:800;color:var(--text-muted);width:26px;">#${idx + 1}</span>
            <div class="mini-cards-row">
              ${r.numbers.map((n) => `<span class="mini-num-pill">${n}</span>`).join('')}
            </div>
            <div style="font-size:0.88rem;">
              ${
                r.outcome === 'solved'
                  ? `<strong>${escapeHtml(r.userExpression)} = 24</strong>`
                  : `<span style="color:var(--text-secondary);">参考：<strong>${escapeHtml(r.bestExpression)} = 24</strong></span>`
              }
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:12px;font-size:0.84rem;">
            <span style="color:var(--text-muted);">${formatShortSec(r.elapsedMs)}</span>
            ${badge}
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <section class="glass-panel" style="text-align:center;display:flex;flex-direction:column;gap:16px;">
      <div style="display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;">
        <span class="planet-tier-pill" style="background:${cfg.badgeGradient};">${record.mode === 'competition' ? '🏆 银河速算赛' : '🎯 星际训练营'} · ${cfg.label}</span>
        <span style="font-weight:800;color:var(--text-secondary);">${cfg.planetName}</span>
      </div>

      <div style="display:flex;align-items:center;justify-content:center;gap:24px;flex-wrap:wrap;">
        <div>${renderPlanetSvg(cfg.id)}</div>
        <div class="rank-medallion rank-${record.rank}">${record.rank}</div>
        <div>
          <div style="font-size:2rem;letter-spacing:4px;">${starsHtml}</div>
          <div style="font-size:0.86rem;color:var(--text-secondary);margin-top:4px;">任务完成评级</div>
        </div>
      </div>

      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val" style="color:#fde047;">${record.score}</div>
          <div class="stat-box-label">本局总分</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#34d399;">${record.solvedCount}/${record.totalQuestions}</div>
          <div class="stat-box-label">答对题数 (${accuracy}%)</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#38bdf8;">${formatClock(record.totalElapsedMs)}</div>
          <div class="stat-box-label">总用时</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#f472b6;">${record.maxCombo}</div>
          <div class="stat-box-label">最高连击</div>
        </div>
      </div>

      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
        <button class="btn-cosmic" data-action="replay-same">🔄 再来一局</button>
        ${
          nextDiff
            ? `<button class="btn-cosmic btn-gold" data-action="play-next-tier" data-difficulty="${nextDiff.id}">🚀 挑战下一星：${nextDiff.label}</button>`
            : ''
        }
        <button class="btn-soft" data-action="go-math24">🧮 返回 24 点大厅</button>
        <button class="btn-soft" data-action="go-home">🏠 返回探索首页</button>
      </div>
    </section>

    ${newBadgesHtml}

    <section class="glass-panel" style="display:flex;flex-direction:column;gap:10px;">
      <h3 style="font-size:1.05rem;font-weight:900;">📋 本局题目复盘</h3>
      ${breakdownHtml || '<p style="color:var(--text-muted);">暂无作答记录</p>'}
    </section>
  `;
}
