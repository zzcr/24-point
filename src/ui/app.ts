import { GameStore, type AppState } from '../application/gameStore';
import type { AvatarId, CompetitionVariant, TrainingVariant, UserSettings } from '../core/game/types';
import type { DifficultyId } from '../core/math/difficulty';
import { Fraction, formatOperatorSymbol, type Operator } from '../core/math/fraction';
import { soundEngine } from '../infrastructure/audio/soundEngine';
import { CosmicFxCanvas, getOperatorPalette, type Point } from './canvas/cosmicFx';
import { StarfieldCanvas } from './canvas/starfield';
import { renderArchiveView, type ArchiveTab } from './components/archiveView';
import { renderGameView } from './components/gameView';
import { renderHeader } from './components/header';
import { renderHomeView } from './components/homeView';
import { escapeHtml, formatClock } from './components/icons';
import { renderModal } from './components/modals';
import { renderSummaryView } from './components/summaryView';

function rectCenter(rect: DOMRect): Point {
  return {
    x: rect.left + rect.width * 0.5,
    y: rect.top + rect.height * 0.5,
  };
}

export class Star24App {
  private readonly root: HTMLElement;
  private readonly store: GameStore;
  private readonly starfield: StarfieldCanvas | null;
  private readonly fx: CosmicFxCanvas | null;
  private archiveTab: ArchiveTab = 'overview';
  private lastRenderSignature = '';
  private confirmResetArmed = false;
  private isAnimatingFusion = false;

  constructor(root: HTMLElement, store = new GameStore()) {
    this.root = root;
    this.store = store;

    const starCanvas = document.getElementById('starfield-canvas') as HTMLCanvasElement | null;
    const fxCanvas = document.getElementById('confetti-canvas') as HTMLCanvasElement | null;

    this.starfield = starCanvas ? new StarfieldCanvas(starCanvas) : null;
    this.fx = fxCanvas ? new CosmicFxCanvas(fxCanvas) : null;

    this.store.subscribe((state) => this.onStateChange(state));
    this.store.onCelebrate((intensity) => this.fx?.burst(intensity));

    this.root.addEventListener('click', this.handleClick);
    this.root.addEventListener('submit', this.handleSubmit);
    this.root.addEventListener('change', this.handleChange);
    window.addEventListener('keydown', this.handleKeyDown);
  }

  async mount(): Promise<void> {
    this.starfield?.start();
    this.root.innerHTML = `
      <div class="app-shell" style="align-items:center;justify-content:center;text-align:center;">
        <div class="glass-panel" style="padding:28px 36px;">
          <div style="font-size:2rem;margin-bottom:8px;">🚀</div>
          <div style="font-weight:900;font-size:1.1rem;">正在连接星际档案库 (IndexedDB)...</div>
        </div>
      </div>
    `;
    await this.store.init();
  }

  private computeRenderSignature(state: AppState): string {
    const s = state.activeSession;
    return JSON.stringify({
      ready: state.ready,
      view: state.view,
      modal: state.modal,
      archiveTab: this.archiveTab,
      selectedMode: state.selectedMode,
      selectedDifficulty: state.selectedDifficulty,
      trainingVariant: state.trainingVariant,
      competitionVariant: state.competitionVariant,
      profile: state.profile,
      settings: state.settings,
      mascotMood: state.mascotMood,
      toastId: state.toast?.id ?? null,
      showAllSolutions: state.showAllSolutions,
      activeHint: state.activeHintBanner,
      reviewCount: state.reviewBank.length,
      reviewMastered: state.reviewBank.filter((r) => r.mastered).length,
      historyCount: state.history.length,
      solvedCount: state.solvedPuzzles.length,
      achCount: state.achievements.length,
      lastSessionId: state.lastCompletedSession?.sessionId ?? null,
      sessionSig: s
        ? {
            id: s.sessionId,
            status: s.status,
            idx: s.currentIndex,
            score: s.score,
            combo: s.combo,
            hints: s.hintsUsedTotal,
            resLen: s.results.length,
            board: s.board,
          }
        : null,
    });
  }

  private onStateChange(state: AppState): void {
    document.body.classList.toggle('reduced-motion', state.settings.reducedMotion);
    this.starfield?.setReducedMotion(state.settings.reducedMotion);
    this.fx?.setReducedMotion(state.settings.reducedMotion);

    const sig = this.computeRenderSignature(state);
    if (sig === this.lastRenderSignature) {
      this.patchGameTimerOnly(state);
      return;
    }

    this.lastRenderSignature = sig;
    this.render(state);
  }

  private patchGameTimerOnly(state: AppState): void {
    const session = state.activeSession;
    if (!session || state.view !== 'game') return;

    const timerTextEl = document.getElementById('game-timer-text');
    const timerPillEl = document.getElementById('game-timer-pill');
    if (!timerTextEl || !timerPillEl) return;

    const remainingMs =
      session.timeLimitMs !== null
        ? Math.max(0, session.timeLimitMs - session.totalElapsedMs)
        : session.totalElapsedMs;

    timerTextEl.textContent = formatClock(remainingMs);
    const isUrgent = session.timeLimitMs !== null && remainingMs <= 15_000;
    timerPillEl.classList.toggle('urgent', isUrgent);
  }

  private render(state: AppState): void {
    const diffStats = this.store.getDifficultyStats();
    let mainHtml = '';

    if (state.view === 'home') {
      mainHtml = renderHomeView(state, diffStats);
    } else if (state.view === 'game') {
      mainHtml = renderGameView(state);
    } else if (state.view === 'summary') {
      mainHtml = renderSummaryView(state);
    } else if (state.view === 'archive') {
      mainHtml = renderArchiveView(state, diffStats, this.archiveTab);
    }

    const toastHtml = state.toast
      ? `<div class="toast-float tone-${state.toast.tone}" role="status">${escapeHtml(state.toast.text)}</div>`
      : '';

    this.root.innerHTML = `
      <div class="app-shell">
        ${renderHeader(state)}
        <main class="main-stage">
          ${mainHtml}
        </main>
      </div>
      ${renderModal(state)}
      ${toastHtml}
    `;
  }

  /**
   * Choreographs the dazzling curved-arc comet flight, plasma operator beam,
   * elemental shockwave, and floating holographic equation when fusing two cards!
   */
  private async triggerCardAction(cardId: string): Promise<void> {
    if (this.isAnimatingFusion) return;

    const state = this.store.getState();
    const session = state.activeSession;
    if (!session || session.status !== 'playing') return;

    const board = session.board;
    if (board.questionStatus === 'solved' || board.questionStatus === 'skipped') return;

    const targetCard = board.cards.find((c) => c.id === cardId);
    if (!targetCard) return;

    const targetEl = this.root.querySelector<HTMLElement>(
      `[data-action="click-card"][data-card-id="${cardId}"]`,
    );

    // Case 1: Normal selection / deselection -> tactile stardust ripple
    if (!board.selectedCardId || !board.selectedOp || board.selectedCardId === cardId) {
      if (targetEl) {
        this.fx?.playTapSpark(rectCenter(targetEl.getBoundingClientRect()), '#38bdf8');
      }
      await this.store.handleCardClick(cardId);
      return;
    }

    // Case 2: Fusion merge! Validate first (e.g., div by zero skips flight)
    const firstCard = board.cards.find((c) => c.id === board.selectedCardId);
    if (!firstCard) {
      await this.store.handleCardClick(cardId);
      return;
    }

    const op = board.selectedOp;
    const leftVal = Fraction.fromData(firstCard.value);
    const rightVal = Fraction.fromData(targetCard.value);
    const resultVal = leftVal.apply(op, rightVal);

    if (resultVal === null || state.settings.reducedMotion || !targetEl) {
      await this.store.handleCardClick(cardId);
      return;
    }

    const fromEl = this.root.querySelector<HTMLElement>(
      `[data-action="click-card"][data-card-id="${firstCard.id}"]`,
    );
    const opEl = this.root.querySelector<HTMLElement>(`[data-action="click-op"][data-op="${op}"]`);

    if (!fromEl) {
      await this.store.handleCardClick(cardId);
      return;
    }

    const fromRect = fromEl.getBoundingClientRect();
    const toRect = targetEl.getBoundingClientRect();
    const fromPt = rectCenter(fromRect);
    const toPt = rectCenter(toRect);
    const opPt = opEl
      ? rectCenter(opEl.getBoundingClientRect())
      : { x: (fromPt.x + toPt.x) * 0.5, y: toPt.y + 110 };

    const pal = getOperatorPalette(op);
    const isSolved24 = board.cards.length === 2 && resultVal.equalsInt(24);
    const equationText = `${leftVal.toString()} ${formatOperatorSymbol(op)} ${rightVal.toString()} = ${resultVal.toString()}`;

    this.isAnimatingFusion = true;

    // Create flying comet ghost card matching Card A
    const ghost = document.createElement('div');
    ghost.className = 'flying-card-ghost';
    ghost.style.width = `${fromRect.width}px`;
    ghost.style.height = `${fromRect.height}px`;
    ghost.style.left = `${fromRect.left}px`;
    ghost.style.top = `${fromRect.top}px`;
    ghost.style.background = window.getComputedStyle(fromEl).background;
    ghost.style.setProperty('--ghost-glow', pal.primary);
    ghost.innerHTML = `<div style="font-size:2.4rem;text-shadow:0 2px 8px rgba(0,0,0,0.35);">${escapeHtml(leftVal.toString())}</div>`;
    document.body.appendChild(ghost);

    fromEl.classList.add('launching');
    soundEngine.playWhoosh(op);
    this.fx?.playFusionBeam(fromPt, toPt, opPt, op);

    const durationMs = 285;
    const ctrlX = (fromPt.x + toPt.x) * 0.5;
    const ctrlY = Math.min(fromPt.y, toPt.y) - 68;
    const startTime = performance.now();

    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        const rawT = Math.min(1, (now - startTime) / durationMs);
        // Ease-in-out cubic for snappy launch & strong impact
        const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        const inv = 1 - t;

        const curX = inv * inv * fromPt.x + 2 * inv * t * ctrlX + t * t * toPt.x;
        const curY = inv * inv * fromPt.y + 2 * inv * t * ctrlY + t * t * toPt.y;
        const dx = curX - fromPt.x;
        const dy = curY - fromPt.y;
        const scale = 1 - t * 0.34 + Math.sin(t * Math.PI) * 0.14;
        const rot = Math.sin(t * Math.PI) * (toPt.x >= fromPt.x ? 18 : -18);

        ghost.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale}) rotate(${rot}deg)`;
        ghost.style.opacity = `${1 - Math.max(0, (rawT - 0.78) / 0.22) * 0.65}`;

        if (rawT >= 0.68 && !targetEl.classList.contains('receiving-impact')) {
          targetEl.classList.add('receiving-impact');
        }

        if (rawT < 1) {
          window.requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      window.requestAnimationFrame(step);
    });

    ghost.remove();

    try {
      await this.store.handleCardClick(cardId);
      this.fx?.playFusionImpact({
        from: fromPt,
        to: toPt,
        opOrigin: opPt,
        op,
        equationText,
        isSolved24,
      });

      // Flash the arena border with the operator's elemental glow
      const arena = document.getElementById('game-arena-panel');
      if (arena) {
        arena.style.setProperty('--fusion-flash', isSolved24 ? 'rgba(253, 224, 71, 0.75)' : pal.primary);
        arena.classList.remove('flash-fusion');
        void arena.offsetWidth;
        arena.classList.add('flash-fusion');
      }
    } finally {
      this.isAnimatingFusion = false;
    }
  }

  private triggerOperatorAction(op: Operator): void {
    if (this.isAnimatingFusion) return;
    const opEl = this.root.querySelector<HTMLElement>(`[data-action="click-op"][data-op="${op}"]`);
    if (opEl) {
      const pal = getOperatorPalette(op);
      this.fx?.playTapSpark(rectCenter(opEl.getBoundingClientRect()), pal.primary);
    }
    this.store.handleOperatorClick(op);
  }

  private triggerUndoAction(): void {
    if (this.isAnimatingFusion) return;
    const stage = this.root.querySelector<HTMLElement>('.cards-stage');
    if (stage && (this.store.getState().activeSession?.board.history.length ?? 0) > 0) {
      this.fx?.playUndoSwirl(rectCenter(stage.getBoundingClientRect()));
    }
    this.store.handleUndo();
  }

  private handleClick = (e: MouseEvent): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const actionEl = target.closest<HTMLElement>('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;
    if (!action) return;

    if (action === 'close-modal' && target.closest('[data-stop-propagation="true"]')) {
      if (actionEl.classList.contains('modal-backdrop')) return;
    }

    switch (action) {
      case 'go-home':
        this.confirmResetArmed = false;
        this.store.navigate('home');
        break;
      case 'go-archive':
        this.confirmResetArmed = false;
        this.store.navigate('archive');
        break;
      case 'pause-to-home':
        this.store.navigate('home');
        break;
      case 'open-tutorial':
        this.store.openModal('tutorial');
        break;
      case 'open-profile':
        this.store.openModal('profile');
        break;
      case 'open-settings':
        this.confirmResetArmed = false;
        this.store.openModal('settings');
        break;
      case 'close-modal':
        this.confirmResetArmed = false;
        this.store.openModal('none');
        break;
      case 'toggle-sound': {
        const cur = this.store.getState().settings.soundEnabled;
        void this.store.updateSettings({ soundEnabled: !cur });
        break;
      }
      case 'toggle-setting': {
        const key = actionEl.dataset.key as keyof Omit<UserSettings, 'id'> | undefined;
        if (key) {
          const cur = this.store.getState().settings[key];
          void this.store.updateSettings({ [key]: !cur });
        }
        break;
      }
      case 'select-difficulty': {
        const diff = actionEl.dataset.difficulty as DifficultyId | undefined;
        if (diff) this.store.setDifficulty(diff);
        break;
      }
      case 'select-mode': {
        const mode = actionEl.dataset.mode as 'training' | 'competition' | undefined;
        if (mode) this.store.setMode(mode);
        break;
      }
      case 'set-training-variant': {
        const v = actionEl.dataset.variant as TrainingVariant | undefined;
        if (v) this.store.setTrainingVariant(v);
        break;
      }
      case 'set-comp-variant': {
        const v = actionEl.dataset.variant as CompetitionVariant | undefined;
        if (v) this.store.setCompetitionVariant(v);
        break;
      }
      case 'start-session':
        void this.store.startNewSession();
        break;
      case 'resume-session':
        void this.store.resumeActiveSession();
        break;
      case 'abandon-session':
        void this.store.abandonActiveSession();
        break;
      case 'click-card': {
        const cardId = actionEl.dataset.cardId;
        if (cardId) void this.triggerCardAction(cardId);
        break;
      }
      case 'click-op': {
        const op = actionEl.dataset.op as Operator | undefined;
        if (op) this.triggerOperatorAction(op);
        break;
      }
      case 'undo-move':
        this.triggerUndoAction();
        break;
      case 'reset-board':
        this.store.handleResetBoard();
        break;
      case 'request-hint':
        this.store.handleRequestHint();
        break;
      case 'toggle-solutions':
        this.store.toggleAllSolutions();
        break;
      case 'toggle-bookmark':
        void this.store.toggleBookmarkCurrentPuzzle();
        break;
      case 'skip-question':
        void this.store.handleSkipQuestion();
        break;
      case 'next-question':
        void this.store.goToNextQuestion();
        break;
      case 'finish-now':
        void this.store.finishSession(false);
        break;
      case 'replay-same': {
        const last = this.store.getState().lastCompletedSession;
        if (last) {
          void this.store.startNewSession({
            mode: last.mode,
            difficulty: last.difficulty,
            variant: last.variant,
          });
        }
        break;
      }
      case 'play-next-tier': {
        const diff = actionEl.dataset.difficulty as DifficultyId | undefined;
        const last = this.store.getState().lastCompletedSession;
        if (diff) {
          void this.store.startNewSession({
            mode: last?.mode ?? 'training',
            difficulty: diff,
          });
        }
        break;
      }
      case 'archive-tab': {
        const tab = actionEl.dataset.tab as ArchiveTab | undefined;
        if (tab) {
          this.archiveTab = tab;
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'practice-review': {
        const key = actionEl.dataset.key;
        const item = this.store.getState().reviewBank.find((r) => r.key === key);
        if (item) void this.store.practiceReviewPuzzle(item);
        break;
      }
      case 'remove-review': {
        const key = actionEl.dataset.key;
        if (key) void this.store.removeReviewPuzzle(key);
        break;
      }
      case 'reset-all-data': {
        if (!this.confirmResetArmed) {
          this.confirmResetArmed = true;
          actionEl.textContent = '⚠️ 再点一次确认清空全部存档';
          this.store.showToast('请再次点击按钮以确认清空全部 IndexedDB 存档', 'warning');
        } else {
          this.confirmResetArmed = false;
          void this.store.resetAllProgress();
        }
        break;
      }
    }
  };

  private handleChange = (e: Event): void => {
    const input = e.target as HTMLInputElement | null;
    if (!input || input.name !== 'avatarId') return;
    const picker = input.closest('.avatar-picker');
    if (!picker) return;
    picker.querySelectorAll('.avatar-option').forEach((el) => el.classList.remove('selected'));
    input.closest('.avatar-option')?.classList.add('selected');
  };

  private handleSubmit = (e: SubmitEvent): void => {
    const form = e.target as HTMLFormElement | null;
    if (!form || form.id !== 'profile-form') return;
    e.preventDefault();
    const data = new FormData(form);
    const nickname = String(data.get('nickname') ?? '');
    const avatarId = String(data.get('avatarId') ?? 'astronaut') as AvatarId;
    void this.store.updateProfile(nickname, avatarId);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const state = this.store.getState();

    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape' && state.modal !== 'none') {
      this.store.openModal('none');
      return;
    }

    if (state.view !== 'game' || !state.activeSession || state.modal !== 'none') {
      return;
    }

    const board = state.activeSession.board;
    const isFinished =
      board.questionStatus === 'solved' || board.questionStatus === 'skipped';

    if (isFinished && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      void this.store.goToNextQuestion();
      return;
    }

    if (e.key >= '1' && e.key <= '4') {
      const idx = Number(e.key) - 1;
      const card = board.cards[idx];
      if (card) void this.triggerCardAction(card.id);
      return;
    }

    if (e.key === '+' || e.key === '=') {
      this.triggerOperatorAction('+');
    } else if (e.key === '-') {
      this.triggerOperatorAction('-');
    } else if (e.key === '*' || e.key.toLowerCase() === 'x') {
      this.triggerOperatorAction('*');
    } else if (e.key === '/') {
      e.preventDefault();
      this.triggerOperatorAction('/');
    } else if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
      e.preventDefault();
      this.triggerUndoAction();
    } else if (e.key.toLowerCase() === 'r') {
      this.store.handleResetBoard();
    } else if (e.key.toLowerCase() === 'h') {
      this.store.handleRequestHint();
    }
  };
}
