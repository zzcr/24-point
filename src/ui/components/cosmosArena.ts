import {
  COSMOS_QUESTION_BANK,
  COSMOS_QUIZ_TIER_MAP,
  COSMOS_QUIZ_TIERS,
  gradeCosmosQuiz,
  type CosmosQuizMode,
  type CosmosQuizStatsRecord,
  type CosmosQuizTier,
} from '../../core/cosmos/cosmosQuizBank';
import { escapeHtml, formatClock } from './icons';
import { renderMascotBar } from './mascot';

const KIND_LABELS: Record<string, string> = {
  planets: '🪐 八大行星题',
  extremes: '🏆 宇宙之最题',
  galaxy: '🌌 银河与光年题',
  blackhole: '🕳️ 神秘黑洞题',
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function renderCosmosArenaSection(params: {
  selectedMode: CosmosQuizMode;
  selectedTier: CosmosQuizTier;
  stats: CosmosQuizStatsRecord;
}): string {
  const { selectedMode, selectedTier, stats } = params;
  const session = stats.activeSession;

  if (session && session.status === 'playing') {
    return renderActiveCosmosQuiz(session);
  }
  if (session && session.status === 'summary') {
    return renderCosmosQuizSummary(session, stats);
  }
  return renderCosmosQuizLobby(selectedMode, selectedTier, stats);
}

function renderCosmosQuizLobby(
  selectedMode: CosmosQuizMode,
  selectedTier: CosmosQuizTier,
  stats: CosmosQuizStatsRecord,
): string {
  const cfg = COSMOS_QUIZ_TIER_MAP[selectedTier];
  const acc =
    stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : 0;
  const wrongCount = stats.wrongQuestionIds.length;

  const tierCardsHtml = COSMOS_QUIZ_TIERS.map((t) => {
    const isSel = t.id === selectedTier;
    const bestScore = stats.bestScores[t.id] ?? 0;
    const bestRank = stats.bestRanks[t.id];
    const qCount = selectedMode === 'competition' ? t.competitionCount : t.trainingCount;
    return `
      <button
        class="wq-tier-card ${isSel ? 'selected' : ''}"
        style="--wq-accent:${t.color};"
        data-action="cq-select-tier"
        data-tier="${t.id}"
      >
        <div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
          <span class="world-badge" style="background:${t.color};">${t.badge}</span>
          ${bestRank ? `<span style="font-weight:900;color:#fde047;">最佳 ${bestRank} 级</span>` : ''}
        </div>
        <div style="font-size:1.1rem;font-weight:900;margin-top:4px;">${t.label}</div>
        <div style="font-size:0.8rem;color:var(--text-secondary);line-height:1.45;">${t.subtitle}</div>
        <div style="font-size:0.78rem;color:var(--text-muted);margin-top:auto;padding-top:6px;">
          ${selectedMode === 'competition' ? `🏁 ${qCount} 题 · 限时 ${t.competitionTimeSec} 秒` : `🎯 ${qCount} 题 · 无限时精练`}
          ${bestScore > 0 ? ` ｜ 最高 ${bestScore} 分` : ''}
        </div>
      </button>
    `;
  }).join('');

  return `
    ${renderMascotBar(
      'happy',
      `欢迎挑战「宇宙之最」赛题集！共收录 ${COSMOS_QUESTION_BANK.length} 道太阳系八大行星、银河系与黑洞精选赛题，来测测你是哪一级的宇宙小博士吧！`,
      `已答对 ${stats.totalCorrect} 题`,
    )}

    <section class="glass-panel" style="display:flex;flex-direction:column;gap:14px;">
      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val" style="color:#a78bfa;">${COSMOS_QUESTION_BANK.length}</div>
          <div class="stat-box-label">宇宙赛题总数</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#34d399;">${stats.totalCorrect}</div>
          <div class="stat-box-label">累计答对题数</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#fde047;">${acc}%</div>
          <div class="stat-box-label">历史正确率</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#fb7185;">${wrongCount}</div>
          <div class="stat-box-label">待巩固错题</div>
        </div>
      </div>

      <div>
        <h3 style="font-size:1.05rem;font-weight:900;margin-bottom:10px;">🎮 第一步：选择训练或比赛模式</h3>
        <div class="mode-tabs">
          <button class="mode-card ${selectedMode === 'training' ? 'selected' : ''}" data-action="cq-select-mode" data-mode="training">
            <div class="mode-card-title"><span>🎯</span><span>宇宙训练营</span></div>
            <div class="mode-card-desc">轻松无倒计时压力，支持线索提示与趣味科学解析，错题自动收入巩固本！</div>
          </button>
          <button class="mode-card comp ${selectedMode === 'competition' ? 'selected' : ''}" data-action="cq-select-mode" data-mode="competition">
            <div class="mode-card-title"><span>🏆</span><span>宇宙之最速答赛</span></div>
            <div class="mode-card-desc">限时竞速 + 连击加成 + 速度加分，冲击 S 级银河小船长勋章与最高分纪录！</div>
          </button>
        </div>
      </div>

      <div>
        <h3 style="font-size:1.05rem;font-weight:900;margin-bottom:10px;">🌌 第二步：选择宇宙赛题等级</h3>
        <div class="wq-tiers-grid">
          ${tierCardsHtml}
        </div>
      </div>

      <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;padding-top:4px;">
        <button class="btn-cosmic ${selectedMode === 'competition' ? 'btn-gold' : ''}" data-action="cq-start">
          🚀 ${selectedMode === 'competition' ? `开启「${cfg.label}」宇宙速答赛` : `进入「${cfg.label}」宇宙训练营`}
        </button>
        ${
          wrongCount > 0
            ? `<button class="btn-soft" style="border-color:#fb7185;color:#fda4af;" data-action="cq-start-review">📘 专攻错题巩固（${wrongCount} 题）</button>`
            : ''
        }
      </div>
    </section>
  `;
}

function renderActiveCosmosQuiz(
  session: NonNullable<CosmosQuizStatsRecord['activeSession']>,
): string {
  const q = session.questions[session.currentIndex];
  if (!q) return '';

  const cfg = COSMOS_QUIZ_TIER_MAP[session.tier];
  const answered = session.selectedOption !== null;
  const isCorrect = answered && session.selectedOption === q.correctIndex;
  const isLast = session.currentIndex >= session.questions.length - 1;

  const progressPct = Math.round(
    ((session.currentIndex + (answered ? 1 : 0)) / Math.max(1, session.questions.length)) * 100,
  );
  const clockMs =
    session.timeLimitMs !== null
      ? Math.max(0, session.timeLimitMs - session.totalElapsedMs)
      : session.totalElapsedMs;
  const isUrgent = session.timeLimitMs !== null && clockMs <= 15_000;

  return `
    <div class="game-layout">
      <div class="game-hud">
        <div class="hud-left">
          <button class="btn-soft hud-back-btn" data-action="cq-exit">← 退出</button>
          <span class="world-badge" style="background:${cfg.color};">
            ${session.isReviewRound ? '📘 错题专攻' : `${session.mode === 'competition' ? '🏆 赛' : '🎯 练'} · ${cfg.label}`}
          </span>
        </div>

        <div class="hud-center">
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:800;">
            <span>第 ${session.currentIndex + 1} / ${session.questions.length} 题</span>
            <span style="color:var(--accent-gold);">得分：${session.score}</span>
          </div>
          <div class="hud-progress-track">
            <div class="hud-progress-fill" style="width:${progressPct}%;"></div>
          </div>
        </div>

        <div class="hud-right">
          ${session.combo >= 2 ? `<span class="combo-pill">🔥 ${session.combo}</span>` : ''}
          <div id="cq-timer-pill" class="timer-pill ${isUrgent ? 'urgent' : ''}">
            <span>${session.timeLimitMs !== null ? '⏳' : '⏱️'}</span>
            <span id="cq-timer-text">${formatClock(clockMs)}</span>
          </div>
        </div>
      </div>

      <section class="glass-panel wq-question-panel">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span class="step-chip">${KIND_LABELS[q.kind] ?? '🌌 宇宙问答'}</span>
          ${
            !answered
              ? `<button class="btn-soft" style="padding:5px 12px;font-size:0.8rem;" data-action="cq-hint">💡 看提示</button>`
              : q.focusBodyId
                ? `<button class="btn-soft" style="padding:5px 12px;font-size:0.8rem;border-color:var(--accent-cyan);" data-action="cq-view-solar" data-id="${q.focusBodyId}">🪐 去太阳系看它</button>`
                : ''
          }
        </div>

        <h3 class="wq-prompt">${escapeHtml(q.prompt)}</h3>

        ${
          session.showHint && !answered
            ? `
              <div class="hint-banner">
                <div class="hint-banner-title">💡 星宝宇宙线索</div>
                <div class="hint-banner-msg">${escapeHtml(q.hint)}</div>
              </div>
            `
            : ''
        }

        <div class="wq-options-grid">
          ${q.options
            .map((opt, idx) => {
              let cls = 'wq-option-btn';
              if (answered) {
                if (idx === q.correctIndex) cls += ' correct';
                else if (idx === session.selectedOption) cls += ' wrong';
                else cls += ' muted';
              }
              return `
                <button class="${cls}" data-action="cq-answer" data-idx="${idx}" ${answered ? 'disabled' : ''}>
                  <span class="wq-opt-letter">${OPTION_LETTERS[idx]}</span>
                  <span class="wq-opt-text">${escapeHtml(opt)}</span>
                </button>
              `;
            })
            .join('')}
        </div>

        ${
          answered
            ? `
              <div class="result-action-bar ${isCorrect ? '' : 'skipped'}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                  <div style="flex:1;min-width:200px;">
                    <div style="font-size:1.05rem;font-weight:900;color:${isCorrect ? '#6ee7b7' : '#fdba74'};">
                      ${isCorrect ? `🎉 回答正确！+${session.results[session.results.length - 1]?.pointsEarned ?? 0} 分` : `💡 再记一下！正确答案是 ${OPTION_LETTERS[q.correctIndex]}`}
                    </div>
                    <div style="font-size:0.88rem;color:var(--text-secondary);margin-top:4px;line-height:1.5;">
                      ${escapeHtml(q.explanation)}
                    </div>
                  </div>
                  <button class="btn-cosmic btn-emerald" data-action="cq-next">
                    ${isLast ? '🏆 查看赛绩' : '下一题 →'}
                  </button>
                </div>
              </div>
            `
            : ''
        }
      </section>
    </div>
  `;
}

function renderCosmosQuizSummary(
  session: NonNullable<CosmosQuizStatsRecord['activeSession']>,
  stats: CosmosQuizStatsRecord,
): string {
  const cfg = COSMOS_QUIZ_TIER_MAP[session.tier];
  const correctCount = session.results.filter((r) => r.isCorrect).length;
  const total = session.questions.length;
  const acc = Math.round((correctCount / Math.max(1, total)) * 100);
  const { stars, rank } = gradeCosmosQuiz(session.results, total);
  const starsHtml = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);

  const reviewRows = session.questions
    .map((q, idx) => {
      const rec = session.results[idx];
      const ok = rec?.isCorrect ?? false;
      return `
        <div class="list-row">
          <div style="flex:1;min-width:200px;">
            <div style="font-weight:800;font-size:0.9rem;">
              <span style="color:${ok ? '#34d399' : '#fb7185'};margin-right:6px;">${ok ? '✓' : '✗'}</span>
              #${idx + 1} ${escapeHtml(q.prompt)}
            </div>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:3px;">
              正确答案：<strong style="color:var(--text-primary);">${escapeHtml(q.options[q.correctIndex])}</strong> — ${escapeHtml(q.explanation)}
            </div>
          </div>
          ${
            q.focusBodyId
              ? `<button class="btn-soft" style="padding:6px 10px;font-size:0.76rem;" data-action="cq-view-solar" data-id="${q.focusBodyId}">🪐 去太阳系看</button>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  return `
    <section class="glass-panel" style="text-align:center;display:flex;flex-direction:column;gap:14px;">
      <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;">
        <span class="world-badge" style="background:${cfg.color};">
          ${session.mode === 'competition' ? '🏆 宇宙之最速答赛' : '🎯 宇宙训练营'} · ${cfg.label}
        </span>
      </div>

      <div style="display:flex;align-items:center;justify-content:center;gap:22px;flex-wrap:wrap;">
        <div class="rank-medallion rank-${rank}">${rank}</div>
        <div>
          <div style="font-size:2rem;letter-spacing:4px;">${starsHtml}</div>
          <div style="font-size:0.86rem;color:var(--text-secondary);margin-top:4px;">宇宙之最评级</div>
        </div>
      </div>

      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val" style="color:#fde047;">${session.score}</div>
          <div class="stat-box-label">本局得分</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#34d399;">${correctCount}/${total}</div>
          <div class="stat-box-label">答对题数 (${acc}%)</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#38bdf8;">${formatClock(session.totalElapsedMs)}</div>
          <div class="stat-box-label">总用时</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color:#f472b6;">${session.maxCombo}</div>
          <div class="stat-box-label">最高连击</div>
        </div>
      </div>

      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button class="btn-cosmic" data-action="cq-start">🔄 再来一局</button>
        ${
          stats.wrongQuestionIds.length > 0
            ? `<button class="btn-soft" style="border-color:#fb7185;color:#fda4af;" data-action="cq-start-review">📘 专攻错题（${stats.wrongQuestionIds.length} 题）</button>`
            : ''
        }
        <button class="btn-soft" data-action="cq-back-lobby">📋 返回赛题大厅</button>
        <button class="btn-soft" data-action="cosmos-set-subtab" data-subtab="explore">🪐 回太阳系图鉴</button>
      </div>
    </section>

    <section class="glass-panel" style="display:flex;flex-direction:column;gap:10px;">
      <h3 style="font-size:1.05rem;font-weight:900;">📋 本局宇宙赛题复盘</h3>
      ${reviewRows}
    </section>
  `;
}
