import type { AppState } from '../../application/gameStore';
import { ACHIEVEMENT_DEFS } from '../../core/game/achievements';
import type { DifficultyStats } from '../../core/game/types';
import { DIFFICULTY_LIST, DIFFICULTY_MAP } from '../../core/math/difficulty';
import {
  COSMOS_QUIZ_TIERS,
  type CosmosQuizStatsRecord,
} from '../../core/cosmos/cosmosQuizBank';
import {
  EARTH_QUIZ_TIERS,
  type EarthQuizStatsRecord,
} from '../../core/science/earthQuizBank';
import {
  WORLD_QUIZ_TIERS,
  type WorldQuizStatsRecord,
} from '../../core/world/worldQuizBank';
import { escapeHtml, formatClock, renderPlanetSvg } from './icons';

export type ArchiveTab = 'overview' | 'review' | 'history' | 'badges';

export function renderArchiveView(
  state: AppState,
  difficultyStats: readonly DifficultyStats[],
  activeTab: ArchiveTab,
  worldQuizStats?: WorldQuizStatsRecord,
  earthQuizStats?: EarthQuizStatsRecord,
  cosmosQuizStats?: CosmosQuizStatsRecord,
): string {
  const { profile, reviewBank, history, achievements } = state;
  const unlockedSet = new Set(achievements.map((a) => a.id));

  let contentHtml = '';

  if (activeTab === 'overview') {
    const tierRows = DIFFICULTY_LIST.map((cfg) => {
      const stat = difficultyStats.find((s) => s.difficulty === cfg.id);
      return `
        <div class="list-row">
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="width:46px;height:46px;display:flex;align-items:center;">${renderPlanetSvg(cfg.id)}</div>
            <div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="planet-tier-pill" style="background:${cfg.badgeGradient};">${cfg.label}</span>
                <strong>${cfg.planetName}</strong>
              </div>
              <div style="font-size:0.8rem;color:var(--text-muted);margin-top:3px;">${cfg.gradeHint}</div>
            </div>
          </div>
          <div style="display:flex;gap:16px;font-size:0.86rem;flex-wrap:wrap;">
            <span>已破题：<strong style="color:#34d399;">${stat?.uniqueSolved ?? 0}</strong></span>
            <span>完成场次：<strong>${stat?.completedSessions ?? 0}</strong></span>
            <span>赛场最高：<strong style="color:#fde047;">${stat?.bestCompetitionScore ?? 0}</strong></span>
            <span>最佳赛评：<strong style="color:#38bdf8;">${stat?.bestCompetitionRank ?? '—'}</strong></span>
          </div>
        </div>
      `;
    }).join('');

    contentHtml = `
      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val" style="color:#38bdf8;">${profile.totalSolved}</div>
          <div class="stat-box-label">累计破题总数</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#fde047;">⭐ ${profile.totalStars}</div>
          <div class="stat-box-label">累计获得星星</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#f472b6;">${profile.bestCombo}</div>
          <div class="stat-box-label">历史最高连击</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#a78bfa;">${profile.fractionSolvedCount}</div>
          <div class="stat-box-label">攻克分数神题</div>
        </div>
      </div>

      <div class="glass-panel" style="display:flex;flex-direction:column;gap:10px;">
        <h3 style="font-size:1.05rem;font-weight:900;">🧮 速算 24 点 · 五大难度星球探索进度</h3>
        ${tierRows}
      </div>

      ${
        earthQuizStats
          ? `
            <div class="glass-panel" style="display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <h3 style="font-size:1.05rem;font-weight:900;">🌍 地球课堂 · 天文赛题成长记录</h3>
                <button class="btn-soft" style="padding:5px 12px;font-size:0.8rem;" data-action="portal-go-science-arena">🏆 去挑战天文赛题</button>
              </div>
              ${EARTH_QUIZ_TIERS.map(
                (t) => `
                <div class="list-row">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="world-badge" style="background:${t.color};">${t.badge}</span>
                    <strong>${t.label}</strong>
                  </div>
                  <div style="display:flex;gap:16px;font-size:0.85rem;">
                    <span>最高得分：<strong style="color:#fde047;">${earthQuizStats.bestScores[t.id] ?? 0}</strong></span>
                    <span>最佳评级：<strong style="color:#38bdf8;">${earthQuizStats.bestRanks[t.id] ?? '—'}</strong></span>
                  </div>
                </div>
              `,
              ).join('')}
            </div>
          `
          : ''
      }

      ${
        cosmosQuizStats
          ? `
            <div class="glass-panel" style="display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <h3 style="font-size:1.05rem;font-weight:900;">🌌 宇宙科普 · 宇宙之最赛题成长记录</h3>
                <button class="btn-soft" style="padding:5px 12px;font-size:0.8rem;" data-action="portal-go-cosmos-arena">🏆 去挑战宇宙之最</button>
              </div>
              ${COSMOS_QUIZ_TIERS.map(
                (t) => `
                <div class="list-row">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="world-badge" style="background:${t.color};">${t.badge}</span>
                    <strong>${t.label}</strong>
                  </div>
                  <div style="display:flex;gap:16px;font-size:0.85rem;">
                    <span>最高得分：<strong style="color:#fde047;">${cosmosQuizStats.bestScores[t.id] ?? 0}</strong></span>
                    <span>最佳评级：<strong style="color:#38bdf8;">${cosmosQuizStats.bestRanks[t.id] ?? '—'}</strong></span>
                  </div>
                </div>
              `,
              ).join('')}
            </div>
          `
          : ''
      }

      ${
        worldQuizStats
          ? `
            <div class="glass-panel" style="display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <h3 style="font-size:1.05rem;font-weight:900;">🏔️ 世界之最 · 地理赛题成长记录</h3>
                <button class="btn-soft" style="padding:5px 12px;font-size:0.8rem;" data-action="portal-go-world-arena">🏆 去挑战地理赛题</button>
              </div>
              ${WORLD_QUIZ_TIERS.map(
                (t) => `
                <div class="list-row">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="world-badge" style="background:${t.color};">${t.badge}</span>
                    <strong>${t.label}</strong>
                  </div>
                  <div style="display:flex;gap:16px;font-size:0.85rem;">
                    <span>最高得分：<strong style="color:#fde047;">${worldQuizStats.bestScores[t.id] ?? 0}</strong></span>
                    <span>最佳评级：<strong style="color:#38bdf8;">${worldQuizStats.bestRanks[t.id] ?? '—'}</strong></span>
                  </div>
                </div>
              `,
              ).join('')}
            </div>
          `
          : ''
      }
    `;
  } else if (activeTab === 'review') {
    const rows =
      reviewBank.length === 0
        ? `<div class="glass-panel" style="text-align:center;color:var(--text-muted);padding:32px;">错题收藏本还是空的哦！遇到有趣的难题可以点击「收藏」，或者跳过的题会自动收录到这里。</div>`
        : reviewBank
            .map((item) => {
              const cfg = DIFFICULTY_MAP[item.difficulty];
              return `
                <div class="list-row">
                  <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <span class="planet-tier-pill" style="background:${cfg.badgeGradient};">${cfg.label}</span>
                    <div class="mini-cards-row">
                      ${item.numbers.map((n) => `<span class="mini-num-pill">${n}</span>`).join('')}
                    </div>
                    <div>
                      <div style="font-size:0.86rem;font-weight:800;">
                        ${item.mastered ? '<span style="color:#34d399;">✓ 已攻克</span>' : '<span style="color:#fbbf24;">待攻克</span>'}
                        ${item.requiresFraction ? ' · 🔮 分数题' : ''}
                      </div>
                      <div style="font-size:0.8rem;color:var(--text-muted);">参考解法：${escapeHtml(item.bestExpression)} = 24</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:8px;">
                    <button class="btn-soft" style="border-color:var(--accent-cyan);" data-action="practice-review" data-key="${item.key}">🚀 重新挑战</button>
                    <button class="btn-soft danger" data-action="remove-review" data-key="${item.key}">移除</button>
                  </div>
                </div>
              `;
            })
            .join('');

    contentHtml = `
      <div class="glass-panel" style="display:flex;flex-direction:column;gap:10px;">
        <h3 style="font-size:1.05rem;font-weight:900;">📘 星际错题与收藏本（共 ${reviewBank.length} 题）</h3>
        ${rows}
      </div>
    `;
  } else if (activeTab === 'history') {
    const rows =
      history.length === 0
        ? `<div style="text-align:center;color:var(--text-muted);padding:28px;">还没有完成过训练或比赛哦，快去星际大厅发射出发吧！🚀</div>`
        : history
            .slice(0, 30)
            .map((h) => {
              const cfg = DIFFICULTY_MAP[h.difficulty];
              const dateStr = new Date(h.completedAt).toLocaleString('zh-CN', {
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              });
              return `
                <div class="list-row">
                  <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <span class="planet-tier-pill" style="background:${cfg.badgeGradient};">
                      ${h.mode === 'competition' ? '🏆 赛' : '🎯 练'} · ${cfg.label}
                    </span>
                    <strong>评级 ${h.rank}</strong>
                    <span style="color:var(--accent-gold);">${'⭐'.repeat(h.starsEarned)}</span>
                    <span style="font-size:0.86rem;color:var(--text-secondary);">答对 ${h.solvedCount}/${h.totalQuestions}</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:14px;font-size:0.84rem;">
                    <strong style="color:#fde047;">${h.score} 分</strong>
                    <span style="color:var(--text-muted);">⏱️ ${formatClock(h.totalElapsedMs)}</span>
                    <span style="color:var(--text-muted);">${dateStr}</span>
                  </div>
                </div>
              `;
            })
            .join('');

    contentHtml = `
      <div class="glass-panel" style="display:flex;flex-direction:column;gap:10px;">
        <h3 style="font-size:1.05rem;font-weight:900;">📜 历史训练与比赛记录（最近 30 场）</h3>
        ${rows}
      </div>
    `;
  } else {
    const cards = ACHIEVEMENT_DEFS.map((def) => {
      const unlocked = unlockedSet.has(def.id);
      return `
        <div class="badge-card ${unlocked ? 'unlocked' : 'locked'}">
          <div class="badge-icon">${def.icon}</div>
          <div style="font-weight:900;font-size:0.95rem;">${def.title}</div>
          <div style="font-size:0.78rem;color:var(--text-secondary);line-height:1.4;">${def.description}</div>
          <div style="font-size:0.74rem;font-weight:800;color:${unlocked ? '#34d399' : 'var(--text-muted)'};">
            ${unlocked ? '✨ 已点亮' : '🔒 未解锁'}
          </div>
        </div>
      `;
    }).join('');

    contentHtml = `
      <div class="glass-panel">
        <h3 style="font-size:1.05rem;font-weight:900;margin-bottom:12px;">🏅 宇宙勋章墙（已解锁 ${achievements.length}/${ACHIEVEMENT_DEFS.length}）</h3>
        <div class="badges-grid">${cards}</div>
      </div>
    `;
  }

  return `
    <div class="glass-panel" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
      <div>
        <h2 style="font-size:1.2rem;font-weight:900;">📓 ${escapeHtml(profile.nickname)} 的星芽探知成长档案</h2>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-top:2px;">汇总 24 点速算与世界之最地理赛题的全部战绩、错题与勋章（IndexedDB 持久化）</p>
      </div>
      <div class="tab-bar" role="tablist">
        <button class="nav-pill ${activeTab === 'overview' ? 'active' : ''}" data-action="archive-tab" data-tab="overview">🪐 星系进度</button>
        <button class="nav-pill ${activeTab === 'review' ? 'active' : ''}" data-action="archive-tab" data-tab="review">📘 错题本 (${reviewBank.length})</button>
        <button class="nav-pill ${activeTab === 'history' ? 'active' : ''}" data-action="archive-tab" data-tab="history">📜 战绩 (${history.length})</button>
        <button class="nav-pill ${activeTab === 'badges' ? 'active' : ''}" data-action="archive-tab" data-tab="badges">🏅 勋章 (${achievements.length})</button>
      </div>
    </div>

    ${contentHtml}
  `;
}
