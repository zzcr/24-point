import type { AppState } from '../../application/gameStore';
import type { DifficultyStats } from '../../core/game/types';
import { DIFFICULTY_LIST, DIFFICULTY_MAP } from '../../core/math/difficulty';
import { escapeHtml, formatClock, renderPlanetSvg } from './icons';
import { renderMascotBar } from './mascot';

export function renderHomeView(
  state: AppState,
  difficultyStats: readonly DifficultyStats[],
): string {
  const {
    selectedMode,
    selectedDifficulty,
    trainingVariant,
    competitionVariant,
    activeSession,
    profile,
  } = state;

  const currentCfg = DIFFICULTY_MAP[selectedDifficulty];
  const currentStats = difficultyStats.find((d) => d.difficulty === selectedDifficulty);

  const resumeBannerHtml =
    activeSession && activeSession.status !== 'completed'
      ? (() => {
          const cfg = DIFFICULTY_MAP[activeSession.difficulty];
          const modeLabel = activeSession.mode === 'competition' ? '🏆 银河速算赛' : '🎯 星际训练营';
          const progressText =
            activeSession.variant === 'endless' || activeSession.variant === 'blitz'
              ? `已挑战 ${activeSession.currentIndex + 1} 题`
              : `第 ${activeSession.currentIndex + 1} / ${activeSession.puzzles.length} 题`;
          const timeText =
            activeSession.timeLimitMs !== null
              ? `剩余 ${formatClock(Math.max(0, activeSession.timeLimitMs - activeSession.totalElapsedMs))}`
              : `已用时 ${formatClock(activeSession.totalElapsedMs)}`;
          return `
            <section class="resume-banner" aria-label="继续未完成任务">
              <div>
                <div class="resume-badge">💾 IndexedDB 本地存档已就绪</div>
                <div style="font-size:1.08rem;font-weight:900;">
                  ${modeLabel} · ${cfg.label}（${cfg.planetName}）
                </div>
                <div style="font-size:0.86rem;color:var(--text-secondary);margin-top:4px;">
                  进度：${progressText} ｜ 得分：${activeSession.score} ｜ ${timeText}
                </div>
              </div>
              <div class="resume-actions">
                <button class="btn-cosmic btn-gold" data-action="resume-session">
                  ▶️ 继续上次进度
                </button>
                <button class="btn-soft danger" data-action="abandon-session">
                  放弃任务
                </button>
              </div>
            </section>
          `;
        })()
      : '';

  const variantPillsHtml =
    selectedMode === 'training'
      ? `
        <div class="variant-pills" role="group" aria-label="训练类型">
          <button class="variant-pill ${trainingVariant === 'mission' ? 'active' : ''}" data-action="set-training-variant" data-variant="mission">
            🌟 闯关任务（${currentCfg.defaultQuestionCount} 题拿星）
          </button>
          <button class="variant-pill ${trainingVariant === 'endless' ? 'active' : ''}" data-action="set-training-variant" data-variant="endless">
            ♾️ 无限自由练（随时结算）
          </button>
        </div>
      `
      : `
        <div class="variant-pills" role="group" aria-label="赛制选择">
          <button class="variant-pill ${competitionVariant === 'standard' ? 'active' : ''}" data-action="set-comp-variant" data-variant="standard">
            🏁 标准赛（${currentCfg.defaultQuestionCount} 题 · 限时 ${Math.round(currentCfg.competitionTimeLimitSec / 60)} 分钟）
          </button>
          <button class="variant-pill ${competitionVariant === 'blitz' ? 'active' : ''}" data-action="set-comp-variant" data-variant="blitz">
            ⚡ 3分钟极限冲刺赛
          </button>
        </div>
      `;

  const planetCardsHtml = DIFFICULTY_LIST.map((cfg) => {
    const stat = difficultyStats.find((s) => s.difficulty === cfg.id);
    const isSelected = cfg.id === selectedDifficulty;
    const starsStr = '★'.repeat(cfg.stars) + '☆'.repeat(5 - cfg.stars);
    return `
      <button
        class="planet-card ${isSelected ? 'selected' : ''}"
        style="--planet-accent:${cfg.accentColor};--planet-glow:${cfg.accentGlow};"
        data-action="select-difficulty"
        data-difficulty="${cfg.id}"
        aria-pressed="${isSelected}"
      >
        <div class="planet-svg-wrap">${renderPlanetSvg(cfg.id)}</div>
        <div class="planet-card-body">
          <div class="planet-card-head">
            <span class="planet-tier-pill" style="background:${cfg.badgeGradient};">${cfg.label}</span>
            <div class="planet-name">${cfg.planetName}</div>
          </div>
          <div class="planet-stars" aria-label="难度${cfg.stars}星">${starsStr}</div>
          <div class="planet-meta">已破 ${stat?.uniqueSolved ?? 0} 题${stat?.bestCompetitionRank ? ` · 赛评 ${stat.bestCompetitionRank}` : ''}</div>
        </div>
      </button>
    `;
  }).join('');

  return `
    ${resumeBannerHtml}

    ${renderMascotBar(
      'idle',
      `你好呀 ${profile.nickname}！选好模式和难度星球，我们一起把 4 个数字能量合成「24」吧！所有进度都会自动保存哦~`,
      `已解 ${profile.totalSolved} 题`,
    )}

    <section class="glass-panel" aria-label="选择 5 个难度星球">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;flex-wrap:wrap;">
        <div>
          <h2 style="font-size:1.15rem;font-weight:900;">🪐 第一步：选择 5 维度难度星球</h2>
          <p style="font-size:0.84rem;color:var(--text-muted);margin-top:2px;">赛题与训练均严格按「上手 · 容易 · 中等 · 困难 · 专业」科学分级出题</p>
        </div>
        <span style="font-size:0.82rem;color:var(--accent-gold);font-weight:800;">当前已选：${currentCfg.label} · ${currentCfg.planetName}</span>
      </div>
      <div class="planet-grid">
        ${planetCardsHtml}
      </div>
    </section>

    <section class="hero-grid">
      <div class="glass-panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
        <div>
          <h2 style="font-size:1.12rem;font-weight:900;margin-bottom:12px;">🎮 第二步：选择训练或比赛模式</h2>
          <div class="mode-tabs">
            <button class="mode-card ${selectedMode === 'training' ? 'selected' : ''}" data-action="select-mode" data-mode="training">
              <div class="mode-card-title"><span>🎯</span><span>星际训练营</span></div>
              <div class="mode-card-desc">轻松无倒计时压力，支持 3 级分步提示、多解学习与错题积累，稳步提升数感。</div>
            </button>
            <button class="mode-card comp ${selectedMode === 'competition' ? 'selected' : ''}" data-action="select-mode" data-mode="competition">
              <div class="mode-card-title"><span>🏆</span><span>银河速算赛</span></div>
              <div class="mode-card-desc">倒计时竞速 + 连击加成 + 速度加分，冲击 S 级勋章与各难度最高分纪录！</div>
            </button>
          </div>
          ${variantPillsHtml}
        </div>
      </div>

      <div class="glass-panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;border-color:${currentCfg.accentColor};">
        <div style="display:flex;align-items:center;gap:14px;">
          <div style="flex-shrink:0;">${renderPlanetSvg(currentCfg.id)}</div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="planet-tier-pill" style="background:${currentCfg.badgeGradient};">${currentCfg.label}</span>
              <span style="font-size:1.1rem;font-weight:900;">${currentCfg.planetName}</span>
            </div>
            <div style="font-size:0.82rem;color:var(--accent-cyan);font-weight:700;margin-top:4px;">${currentCfg.gradeHint}</div>
          </div>
        </div>

        <p style="font-size:0.9rem;color:var(--text-secondary);line-height:1.55;">
          ${escapeHtml(currentCfg.description)}
        </p>

        <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:0.82rem;color:var(--text-muted);">
          <span>🏅 本星已破：<strong style="color:#fff">${currentStats?.uniqueSolved ?? 0}</strong> 题</span>
          <span>🏆 赛场最高：<strong style="color:#fde047">${currentStats?.bestCompetitionScore ?? 0}</strong> 分</span>
          ${
            selectedMode === 'competition'
              ? `<span>💡 赛场提示上限：<strong style="color:#fff">${currentCfg.competitionHintLimit}</strong> 次</span>`
              : `<span>💡 提示支持：<strong style="color:#34d399">3级分步引导</strong></span>`
          }
        </div>

        <button class="btn-cosmic ${selectedMode === 'competition' ? 'btn-gold' : ''}" style="width:100%;" data-action="start-session">
          🚀 ${selectedMode === 'competition' ? `开启「${currentCfg.label}」银河速算赛` : `进入「${currentCfg.label}」星际训练营`}
        </button>
      </div>
    </section>
  `;
}
