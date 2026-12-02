import type { AppState } from '../../application/gameStore';
import type { CardNode } from '../../core/game/types';
import { DIFFICULTY_MAP } from '../../core/math/difficulty';
import { Fraction, formatOperatorSymbol, type Operator } from '../../core/math/fraction';
import { escapeHtml, formatClock, formatPokerLabel } from './icons';
import { renderMascotBar } from './mascot';

const OPERATOR_META: Record<
  Operator,
  { cls: string; tag: string; coreBg: string; coreGlow: string }
> = {
  '+': {
    cls: 'op-add',
    tag: '聚变',
    coreBg: 'linear-gradient(135deg, #34d399, #059669)',
    coreGlow: 'rgba(52, 211, 153, 0.8)',
  },
  '-': {
    cls: 'op-sub',
    tag: '激光',
    coreBg: 'linear-gradient(135deg, #38bdf8, #2563eb)',
    coreGlow: 'rgba(56, 189, 248, 0.85)',
  },
  '*': {
    cls: 'op-mul',
    tag: '超新星',
    coreBg: 'linear-gradient(135deg, #f472b6, #9333ea)',
    coreGlow: 'rgba(244, 114, 182, 0.85)',
  },
  '/': {
    cls: 'op-div',
    tag: '量子',
    coreBg: 'linear-gradient(135deg, #fbbf24, #ea580c)',
    coreGlow: 'rgba(251, 191, 36, 0.85)',
  },
};

function renderCardValueHtml(card: CardNode): string {
  const frac = Fraction.fromData(card.value);
  if (frac.isInteger()) {
    return `<div class="num-card-value">${frac.n}</div>`;
  }
  return `
    <div class="fraction-stack" aria-label="${frac.n} 分之 ${frac.d}">
      <span class="fraction-num">${frac.n}</span>
      <span class="fraction-bar"></span>
      <span class="fraction-den">${frac.d}</span>
    </div>
  `;
}

export function renderGameView(state: AppState): string {
  const session = state.activeSession;
  if (!session) return '';

  const cfg = DIFFICULTY_MAP[session.difficulty];
  const puzzle = session.puzzles[session.currentIndex];
  const board = session.board;
  const isEndlessOrBlitz = session.variant === 'endless' || session.variant === 'blitz';

  const progressPct = isEndlessOrBlitz
    ? Math.min(100, ((session.results.length % 10) / 10) * 100 || 10)
    : Math.min(
        100,
        ((session.currentIndex +
          (board.questionStatus === 'solved' || board.questionStatus === 'skipped' ? 1 : 0)) /
          session.puzzles.length) *
          100,
      );

  const remainingMs =
    session.timeLimitMs !== null
      ? Math.max(0, session.timeLimitMs - session.totalElapsedMs)
      : session.totalElapsedMs;
  const isUrgent = session.timeLimitMs !== null && remainingMs <= 15_000;

  const isBookmarked = puzzle ? state.reviewBank.some((r) => r.key === puzzle.key) : false;

  const isFinishedQuestion =
    board.questionStatus === 'solved' || board.questionStatus === 'skipped';

  const isLastFixedQuestion =
    !isEndlessOrBlitz && session.currentIndex >= session.puzzles.length - 1;

  const selectedCard = board.selectedCardId
    ? board.cards.find((c) => c.id === board.selectedCardId) ?? null
    : null;
  const selectedValText = selectedCard ? Fraction.fromData(selectedCard.value).toString() : null;
  const opMeta = board.selectedOp ? OPERATOR_META[board.selectedOp] : null;
  const isArmed = Boolean(selectedCard && board.selectedOp);

  // Holographic Fusion Reactor Bar
  const reactorHtml = !isFinishedQuestion
    ? `
      <div class="fusion-reactor ${isArmed ? 'is-armed' : ''}" style="${opMeta ? `--reactor-color:${opMeta.coreGlow};` : ''}" aria-label="能量融合反应堆">
        <span class="reactor-slot ${selectedValText ? 'filled' : 'waiting'}">
          ${selectedValText ? escapeHtml(selectedValText) : '?'}
        </span>
        <span class="reactor-beam ${selectedValText ? 'lit' : ''}"></span>
        <span class="reactor-core ${opMeta ? 'lit' : ''}" style="${opMeta ? `--core-bg:${opMeta.coreBg};--core-glow:${opMeta.coreGlow};` : ''}">
          ${board.selectedOp ? formatOperatorSymbol(board.selectedOp) : '✦'}
        </span>
        <span class="reactor-beam ${isArmed ? 'lit' : ''}"></span>
        <span class="reactor-slot ${isArmed ? 'waiting' : ''}">
          ${isArmed ? '选卡' : '?'}
        </span>
        <span class="reactor-target">⚡ 目标 24</span>
      </div>
    `
    : '';

  const cardsHtml = board.cards
    .map((card, idx) => {
      const isSelected = board.selectedCardId === card.id;
      const isReadyTarget = Boolean(isArmed && !isSelected && !isFinishedQuestion);
      const pokerLabel =
        state.settings.showPokerLabels && card.isOriginal
          ? formatPokerLabel(card.value.n)
          : null;
      const statusClass =
        board.cards.length === 1 && board.questionStatus === 'solved'
          ? 'status-solved'
          : board.cards.length === 1 && board.questionStatus === 'wrong'
            ? 'status-wrong'
            : '';

      const classes = [
        'num-card',
        card.isOriginal ? `color-${card.colorIndex % 4}` : 'is-merged',
        isSelected ? 'selected' : '',
        isReadyTarget ? 'ready-target' : '',
        card.justMerged ? 'just-merged' : '',
        statusClass,
      ]
        .filter(Boolean)
        .join(' ');

      return `
        <button
          class="${classes}"
          data-action="click-card"
          data-card-id="${card.id}"
          ${isFinishedQuestion ? 'disabled' : ''}
          aria-pressed="${isSelected}"
          aria-label="数字卡片 ${Fraction.fromData(card.value).toString()}"
        >
          <span class="num-card-shine" aria-hidden="true"></span>
          ${isSelected ? `<span class="num-card-lock-frame" aria-hidden="true"></span><span class="num-card-selected-badge">⚡ 已选中</span>` : ''}
          <span class="num-card-hotkey">${idx + 1}</span>
          ${pokerLabel ? `<span class="num-card-poker">${pokerLabel}</span>` : ''}
          ${renderCardValueHtml(card)}
          ${!card.isOriginal ? `<span class="num-card-expr" title="${escapeHtml(card.expr)}">${escapeHtml(card.expr)}</span>` : ''}
        </button>
      `;
    })
    .join('');

  const operators: Operator[] = ['+', '-', '*', '/'];
  const operatorsHtml = operators
    .map((op) => {
      const active = board.selectedOp === op;
      const meta = OPERATOR_META[op];
      return `
        <button
          class="op-orb ${meta.cls} ${active ? 'active' : ''}"
          data-action="click-op"
          data-op="${op}"
          ${isFinishedQuestion ? 'disabled' : ''}
          aria-pressed="${active}"
          aria-label="运算符 ${formatOperatorSymbol(op)} ${meta.tag}"
        >
          <span class="op-orb-symbol">${formatOperatorSymbol(op)}</span>
          <span class="op-orb-tag">${meta.tag}</span>
        </button>
      `;
    })
    .join('');

  const stepsTrailHtml =
    board.stepsLog.length > 0
      ? board.stepsLog
          .map((s, idx) => `<span class="step-chip">第${idx + 1}步：${escapeHtml(s)}</span>`)
          .join('')
      : `<span style="font-size:0.84rem;color:var(--text-muted);">✨ 选两张数字卡 + 元素符号，触发星际能量融合（快捷键 1~4 和 +-*/）</span>`;

  const hintBannerHtml =
    state.activeHintBanner && !isFinishedQuestion
      ? `
        <div class="hint-banner">
          <div class="hint-banner-title">✨ ${escapeHtml(state.activeHintBanner.title)}</div>
          <div class="hint-banner-msg">${escapeHtml(state.activeHintBanner.message)}</div>
        </div>
      `
      : '';

  const lastResult = session.results[session.results.length - 1];
  const altSolutionsHtml =
    isFinishedQuestion && state.currentSolutions.length > 0
      ? `
        <div>
          <button class="btn-soft" style="padding:6px 12px;font-size:0.82rem;" data-action="toggle-solutions">
            ${state.showAllSolutions ? '收起更多解法 ▲' : `查看全部参考解法（共 ${state.currentSolutions.length} 种）▼`}
          </button>
          ${
            state.showAllSolutions
              ? `
                <div class="alt-solutions-list" style="margin-top:10px;">
                  ${state.currentSolutions
                    .slice(0, 8)
                    .map((s) => `<span class="alt-sol-chip">${escapeHtml(s.expression)} = 24</span>`)
                    .join('')}
                </div>
              `
              : ''
          }
        </div>
      `
      : '';

  const resultBarHtml = isFinishedQuestion
    ? `
      <div class="result-action-bar ${board.questionStatus === 'skipped' ? 'skipped' : ''}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            ${
              board.questionStatus === 'solved'
                ? `
                  <div style="font-size:1.12rem;font-weight:900;color:#6ee7b7;">
                    🎉 破题成功！+${lastResult?.pointsEarned ?? 0} 分
                  </div>
                  <div style="font-size:0.9rem;color:#e2e8f0;margin-top:3px;">
                    你的算式：<strong>${escapeHtml(board.lastExpression)} = 24</strong>
                  </div>
                `
                : `
                  <div style="font-size:1.08rem;font-weight:900;color:#fdba74;">
                    📘 本题已跳过并收入错题本
                  </div>
                  <div style="font-size:0.9rem;color:#e2e8f0;margin-top:3px;">
                    参考解法：<strong>${escapeHtml(puzzle?.bestExpression ?? '')} = 24</strong>
                  </div>
                `
            }
          </div>
          <button class="btn-cosmic btn-emerald" data-action="next-question">
            ${isLastFixedQuestion ? '🏆 完成并查看战绩' : '下一题 →'}
          </button>
        </div>
        ${altSolutionsHtml}
      </div>
    `
    : '';

  const hintsLeftText =
    session.mode === 'competition'
      ? `(${Math.max(0, cfg.competitionHintLimit - session.hintsUsedTotal)})`
      : `(${board.hintLevel}/3)`;

  return `
    <div class="game-layout">
      <div class="game-hud">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button class="btn-soft" style="padding:7px 12px;font-size:0.84rem;" data-action="pause-to-home">
            ← 暂停返回
          </button>
          <span class="planet-tier-pill" style="background:${cfg.badgeGradient};">
            ${session.mode === 'competition' ? '🏆 赛' : '🎯 练'} · ${cfg.label}
          </span>
          ${puzzle?.requiresFraction ? `<span class="step-chip" style="background:rgba(167,139,250,0.28);border-color:#a78bfa;color:#ede9fe;">🔮 分数神题</span>` : ''}
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:800;">
            <span>${isEndlessOrBlitz ? `第 ${session.currentIndex + 1} 题（已对 ${session.results.filter((r) => r.outcome === 'solved').length} 题）` : `进度：第 ${session.currentIndex + 1} / ${session.puzzles.length} 题`}</span>
            <span style="color:var(--accent-gold);">得分：${session.score}</span>
          </div>
          <div class="hud-progress-track">
            <div class="hud-progress-fill" style="width:${progressPct}%;"></div>
          </div>
        </div>

        <div style="display:flex;align-items:center;gap:8px;justify-content:center;">
          ${session.combo >= 2 ? `<span class="combo-pill">🔥 ${session.combo} 连击</span>` : ''}
          <div id="game-timer-pill" class="timer-pill ${isUrgent ? 'urgent' : ''}" title="${session.timeLimitMs !== null ? '比赛倒计时' : '本次训练用时'}">
            <span>${session.timeLimitMs !== null ? '⏳' : '⏱️'}</span>
            <span id="game-timer-text">${formatClock(remainingMs)}</span>
          </div>
        </div>
      </div>

      ${renderMascotBar(state.mascotMood, board.feedbackText, `目标：24`)}

      <section class="arena-panel" id="game-arena-panel" aria-label="24点能量融合操作区">
        ${reactorHtml}

        <div class="steps-trail">${stepsTrailHtml}</div>

        <div class="cards-stage ${selectedCard && !board.selectedOp ? 'has-first-only' : ''}" data-count="${board.cards.length}">
          ${cardsHtml}
        </div>

        <div class="operators-row" role="group" aria-label="四则运算符号">
          ${operatorsHtml}
        </div>

        ${hintBannerHtml}
        ${resultBarHtml}

        <div class="tools-row">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-soft" data-action="undo-move" ${board.history.length === 0 || isFinishedQuestion ? 'disabled' : ''}>
              ↩️ 撤回
            </button>
            <button class="btn-soft" data-action="reset-board" ${board.history.length === 0 || isFinishedQuestion ? 'disabled' : ''}>
              🔄 重置
            </button>
            <button class="btn-soft" data-action="request-hint" ${isFinishedQuestion || board.hintLevel >= 3 ? 'disabled' : ''}>
              💡 提示 ${hintsLeftText}
            </button>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-soft" data-action="toggle-bookmark" title="收藏到错题本">
              ${isBookmarked ? '⭐ 已收藏' : '☆ 收藏'}
            </button>
            <button class="btn-soft" data-action="skip-question" ${isFinishedQuestion ? 'disabled' : ''}>
              ⏭️ 跳过
            </button>
            ${
              isEndlessOrBlitz && session.results.length > 0
                ? `<button class="btn-soft" style="border-color:var(--accent-gold);color:#fde047;" data-action="finish-now">🏁 结算战绩</button>`
                : ''
            }
          </div>
        </div>
      </section>
    </div>
  `;
}
