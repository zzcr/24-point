import { GameStore, type AppState } from '../application/gameStore';
import type { AvatarId, CompetitionVariant, TrainingVariant, UserSettings } from '../core/game/types';
import type { DifficultyId } from '../core/math/difficulty';
import type { Operator } from '../core/math/fraction';
import { ConfettiCanvas } from './canvas/confetti';
import { StarfieldCanvas } from './canvas/starfield';
import { renderArchiveView, type ArchiveTab } from './components/archiveView';
import { renderGameView } from './components/gameView';
import { renderHeader } from './components/header';
import { renderHomeView } from './components/homeView';
import { escapeHtml, formatClock } from './components/icons';
import { renderModal } from './components/modals';
import { renderSummaryView } from './components/summaryView';

export class Star24App {
  private readonly root: HTMLElement;
  private readonly store: GameStore;
  private readonly starfield: StarfieldCanvas | null;
  private readonly confetti: ConfettiCanvas | null;
  private archiveTab: ArchiveTab = 'overview';
  private lastRenderSignature = '';
  private confirmResetArmed = false;

  constructor(root: HTMLElement, store = new GameStore()) {
    this.root = root;
    this.store = store;

    const starCanvas = document.getElementById('starfield-canvas') as HTMLCanvasElement | null;
    const confettiCanvas = document.getElementById('confetti-canvas') as HTMLCanvasElement | null;

    this.starfield = starCanvas ? new StarfieldCanvas(starCanvas) : null;
    this.confetti = confettiCanvas ? new ConfettiCanvas(confettiCanvas) : null;

    this.store.subscribe((state) => this.onStateChange(state));
    this.store.onCelebrate((intensity) => this.confetti?.burst(intensity));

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
    this.confetti?.setReducedMotion(state.settings.reducedMotion);

    const sig = this.computeRenderSignature(state);
    if (sig === this.lastRenderSignature) {
      // Only clock ticked — patch clock smoothly without re-rendering DOM!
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

  private handleClick = (e: MouseEvent): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const actionEl = target.closest<HTMLElement>('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;
    if (!action) return;

    // Prevent backdrop click from closing when clicking inside modal card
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
        if (cardId) void this.store.handleCardClick(cardId);
        break;
      }
      case 'click-op': {
        const op = actionEl.dataset.op as Operator | undefined;
        if (op) this.store.handleOperatorClick(op);
        break;
      }
      case 'undo-move':
        this.store.handleUndo();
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
    const avatarId = (String(data.get('avatarId') ?? 'astronaut') as AvatarId);
    void this.store.updateProfile(nickname, avatarId);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const state = this.store.getState();

    // Ignore when typing in an input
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
      if (card) void this.store.handleCardClick(card.id);
      return;
    }

    if (e.key === '+' || e.key === '=') {
      this.store.handleOperatorClick('+');
    } else if (e.key === '-') {
      this.store.handleOperatorClick('-');
    } else if (e.key === '*' || e.key.toLowerCase() === 'x') {
      this.store.handleOperatorClick('*');
    } else if (e.key === '/') {
      e.preventDefault();
      this.store.handleOperatorClick('/');
    } else if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
      e.preventDefault();
      this.store.handleUndo();
    } else if (e.key.toLowerCase() === 'r') {
      this.store.handleResetBoard();
    } else if (e.key.toLowerCase() === 'h') {
      this.store.handleRequestHint();
    }
  };
}
