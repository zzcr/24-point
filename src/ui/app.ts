import { GameStore, type AppState } from '../application/gameStore';
import {
  createDefaultCosmosQuizStats,
  generateCosmosQuizSession,
  gradeCosmosQuiz,
  scoreCosmosQuizAnswer,
  type CosmosQuizMode,
  type CosmosQuizRecord,
  type CosmosQuizTier,
} from '../core/cosmos/cosmosQuizBank';
import type { AvatarId, CompetitionVariant, RankGrade, TrainingVariant, UserSettings } from '../core/game/types';
import type { DifficultyId } from '../core/math/difficulty';
import { Fraction, formatOperatorSymbol, type Operator } from '../core/math/fraction';
import {
  createDefaultEarthQuizStats,
  EARTH_QUESTION_BANK,
  generateEarthQuizSession,
  gradeEarthQuiz,
  scoreEarthQuizAnswer,
  type EarthQuizMode,
  type EarthQuizRecord,
  type EarthQuizTier,
} from '../core/science/earthQuizBank';
import {
  createDefaultWorldQuizStats,
  generateWorldQuizSession,
  gradeWorldQuiz,
  scoreWorldQuizAnswer,
  type WorldQuizMode,
  type WorldQuizRecord,
  type WorldQuizTier,
} from '../core/world/worldQuizBank';
import { soundEngine } from '../infrastructure/audio/soundEngine';
import { GameRepository } from '../infrastructure/storage/repository';
import { CosmicFxCanvas, getOperatorPalette, type Point } from './canvas/cosmicFx';
import {
  deriveEarthInfo,
  EarthLabController,
  type EarthLabMode,
  type EarthLabState,
} from './canvas/earthLabCanvas';
import { SolarSystemController } from './canvas/solarSystemCanvas';
import { StarfieldCanvas } from './canvas/starfield';
import { WorldGlobeController } from './canvas/worldGlobeCanvas';
import { renderArchiveView, type ArchiveTab } from './components/archiveView';
import {
  getActiveSolarBody,
  renderCosmosFullscreenHud,
  renderCosmosFullscreenModal,
  renderCosmosSpotlightCard,
  renderCosmosView,
  type CosmosPageState,
  type CosmosSubTab,
} from './components/cosmosView';
import { renderGameView } from './components/gameView';
import { renderHeader } from './components/header';
import { renderHomeView } from './components/homeView';
import { escapeHtml, formatClock } from './components/icons';
import { renderMascotBar } from './components/mascot';
import { renderModal } from './components/modals';
import { renderPortalHomeView } from './components/portalView';
import {
  computeSkyStyle,
  renderScienceFullscreenHud,
  renderScienceFullscreenModal,
  renderScienceView,
  type SciencePageState,
  type ScienceSubTab,
} from './components/scienceView';
import { renderSummaryView } from './components/summaryView';
import type { ComparisonGroup, WorldCategory } from './components/worldData';
import {
  getActiveWorldItem,
  renderWorldFullscreenHud,
  renderWorldFullscreenModal,
  renderWorldSpotlightCard,
  renderWorldView,
  type WorldSubTab,
  type WorldViewState,
} from './components/worldView';

function rectCenter(rect: DOMRect): Point {
  return {
    x: rect.left + rect.width * 0.5,
    y: rect.top + rect.height * 0.5,
  };
}

export class Star24App {
  private readonly root: HTMLElement;
  private readonly store: GameStore;
  private readonly worldRepo = new GameRepository();
  private readonly starfield: StarfieldCanvas | null;
  private readonly fx: CosmicFxCanvas | null;
  private archiveTab: ArchiveTab = 'overview';
  private lastRenderSignature = '';
  private lastHeaderSignature = '';
  private lastModalSignature = '';
  private lastToastSignature = '';
  private shellMounted = false;
  private confirmResetArmed = false;
  private isAnimatingFusion = false;
  private earthLabCtrl: EarthLabController | null = null;
  private earthLabState: EarthLabState = {
    mode: 'daynight',
    cityId: 'shenzhen',
    playing: true,
    speed: 1,
    hour: 8.5,
    orbitDeg: 90,
    tiltDeg: 23.5,
    showRays: true,
    showGuides: true,
  };
  private earthLabFullscreen = false;
  private earthQuizTimer: number | null = null;
  private earthQuizLastTick = 0;
  private sciencePageState: SciencePageState = {
    subTab: 'lab',
    quizMode: 'training',
    quizTier: 'starter',
    quizStats: createDefaultEarthQuizStats(),
  };
  private worldGlobeCtrl: WorldGlobeController | null = null;
  private worldFullscreen = false;
  private worldQuizTimer: number | null = null;
  private worldQuizLastTick = 0;
  private worldState: WorldViewState = {
    subTab: 'explore',
    category: 'all',
    activeMilestoneId: 'everest_v',
    activeComparisonId: 'peaks',
    selectedCardId: 'everest',
    exploredIds: ['everest'],
    autoRotate: false,
    quizMode: 'training',
    quizTier: 'starter',
    quizStats: createDefaultWorldQuizStats(),
  };
  private solarCtrl: SolarSystemController | null = null;
  private cosmosFullscreen = false;
  private cosmosQuizTimer: number | null = null;
  private cosmosQuizLastTick = 0;
  private cosmosPageState: CosmosPageState = {
    subTab: 'explore',
    selectedBodyId: 'saturn',
    playing: true,
    speed: 1,
    topDown: false,
    quizMode: 'training',
    quizTier: 'starter',
    quizStats: createDefaultCosmosQuizStats(),
  };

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
    this.root.addEventListener('input', this.handleInput);
    window.addEventListener('keydown', this.handleKeyDown);
    document.addEventListener('fullscreenchange', this.handleFullscreenChange);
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
    await Promise.all([
      this.store.init(),
      this.worldRepo.loadWorldQuizStats().then((stats) => {
        this.worldState = { ...this.worldState, quizStats: stats };
      }),
      this.worldRepo.loadEarthQuizStats().then((stats) => {
        this.sciencePageState = { ...this.sciencePageState, quizStats: stats };
      }),
      this.worldRepo.loadCosmosQuizStats().then((stats) => {
        this.cosmosPageState = { ...this.cosmosPageState, quizStats: stats };
      }),
    ]);
    this.onStateChange(this.store.getState());
  }

  private computeRenderSignature(state: AppState): string {
    const s = state.activeSession;
    return JSON.stringify({
      ready: state.ready,
      view: state.view,
      modal: state.modal,
      archiveTab: this.archiveTab,
      scienceStatsUpdated: this.sciencePageState.quizStats.updatedAt,
      scienceSig:
        state.view === 'science'
          ? {
              subTab: this.sciencePageState.subTab,
              mode: this.earthLabState.mode,
              cityId: this.earthLabState.cityId,
              playing: this.earthLabState.playing,
              speed: this.earthLabState.speed,
              showRays: this.earthLabState.showRays,
              showGuides: this.earthLabState.showGuides,
              fullscreen: this.earthLabFullscreen,
              tiltIsZero: this.earthLabState.tiltDeg < 2,
              quizMode: this.sciencePageState.quizMode,
              quizTier: this.sciencePageState.quizTier,
              quizSession: this.sciencePageState.quizStats.activeSession
                ? {
                    status: this.sciencePageState.quizStats.activeSession.status,
                    idx: this.sciencePageState.quizStats.activeSession.currentIndex,
                    sel: this.sciencePageState.quizStats.activeSession.selectedOption,
                    hint: this.sciencePageState.quizStats.activeSession.showHint,
                    score: this.sciencePageState.quizStats.activeSession.score,
                  }
                : null,
            }
          : null,
      worldStatsUpdated: this.worldState.quizStats.updatedAt,
      worldSig:
        state.view === 'world'
          ? {
              subTab: this.worldState.subTab,
              category: this.worldState.category,
              activeMilestoneId: this.worldState.activeMilestoneId,
              activeComparisonId: this.worldState.activeComparisonId,
              fullscreen: this.worldFullscreen,
              quizMode: this.worldState.quizMode,
              quizTier: this.worldState.quizTier,
              quizStatsUpdated: this.worldState.quizStats.updatedAt,
              quizSessionState: this.worldState.quizStats.activeSession
                ? {
                    status: this.worldState.quizStats.activeSession.status,
                    idx: this.worldState.quizStats.activeSession.currentIndex,
                    sel: this.worldState.quizStats.activeSession.selectedOption,
                    hint: this.worldState.quizStats.activeSession.showHint,
                    score: this.worldState.quizStats.activeSession.score,
                  }
                : null,
            }
          : null,
      cosmosStatsUpdated: this.cosmosPageState.quizStats.updatedAt,
      cosmosSig:
        state.view === 'cosmos'
          ? {
              subTab: this.cosmosPageState.subTab,
              fullscreen: this.cosmosFullscreen,
              quizMode: this.cosmosPageState.quizMode,
              quizTier: this.cosmosPageState.quizTier,
              quizStatsUpdated: this.cosmosPageState.quizStats.updatedAt,
              quizSessionState: this.cosmosPageState.quizStats.activeSession
                ? {
                    status: this.cosmosPageState.quizStats.activeSession.status,
                    idx: this.cosmosPageState.quizStats.activeSession.currentIndex,
                    sel: this.cosmosPageState.quizStats.activeSession.selectedOption,
                    hint: this.cosmosPageState.quizStats.activeSession.showHint,
                    score: this.cosmosPageState.quizStats.activeSession.score,
                  }
                : null,
            }
          : null,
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
    document.body.classList.toggle('eye-care-mode', state.settings.eyeCareMode);
    this.starfield?.setReducedMotion(state.settings.reducedMotion);
    this.starfield?.setEyeCareMode(state.settings.eyeCareMode);
    this.fx?.setReducedMotion(state.settings.reducedMotion);
    this.fx?.setEyeCareMode(state.settings.eyeCareMode);
    this.earthLabCtrl?.setReducedMotion(state.settings.reducedMotion);
    this.worldGlobeCtrl?.setReducedMotion(state.settings.reducedMotion);
    this.worldGlobeCtrl?.setEyeCareMode(state.settings.eyeCareMode);
    this.solarCtrl?.setReducedMotion(state.settings.reducedMotion);
    this.solarCtrl?.setEyeCareMode(state.settings.eyeCareMode);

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

  private ensureShellMounted(): void {
    if (this.shellMounted && document.getElementById('app-main-slot')) return;
    this.root.innerHTML = `
      <div class="app-shell">
        <div id="app-header-slot"></div>
        <main class="main-stage" id="app-main-slot"></main>
      </div>
      <div id="app-fs-slot"></div>
      <div id="app-modal-slot"></div>
      <div id="app-toast-slot"></div>
    `;
    this.shellMounted = true;
    this.lastHeaderSignature = '';
    this.lastModalSignature = '';
    this.lastToastSignature = '';
  }

  private render(state: AppState): void {
    this.ensureShellMounted();

    const diffStats = this.store.getDifficultyStats();
    let mainHtml = '';

    if (state.view === 'home') {
      mainHtml = renderPortalHomeView(
        state,
        this.worldState.quizStats,
        this.sciencePageState.quizStats,
        this.cosmosPageState.quizStats,
      );
    } else if (state.view === 'math24') {
      mainHtml = renderHomeView(state, diffStats);
    } else if (state.view === 'game') {
      mainHtml = renderGameView(state);
    } else if (state.view === 'summary') {
      mainHtml = renderSummaryView(state);
    } else if (state.view === 'archive') {
      mainHtml = renderArchiveView(
        state,
        diffStats,
        this.archiveTab,
        this.worldState.quizStats,
        this.sciencePageState.quizStats,
        this.cosmosPageState.quizStats,
      );
    } else if (state.view === 'science') {
      mainHtml = renderScienceView(
        this.earthLabState,
        this.sciencePageState,
        this.earthLabFullscreen,
      );
    } else if (state.view === 'world') {
      mainHtml = renderWorldView(this.worldState, this.worldFullscreen);
    } else if (state.view === 'cosmos') {
      mainHtml = renderCosmosView(this.cosmosPageState, this.cosmosFullscreen);
    }

    // Update header ONLY when header-relevant state actually changes (zero flicker on card clicks!)
    const headerSig = JSON.stringify({
      view: state.view,
      nickname: state.profile.nickname,
      avatarId: state.profile.avatarId,
      stars: state.profile.totalStars,
      sound: state.settings.soundEnabled,
      eyeCare: state.settings.eyeCareMode,
      unmastered: state.reviewBank.filter((r) => !r.mastered).length,
    });
    if (headerSig !== this.lastHeaderSignature) {
      this.lastHeaderSignature = headerSig;
      const headerSlot = document.getElementById('app-header-slot');
      if (headerSlot) headerSlot.innerHTML = renderHeader(state);
    }

    // Update modal slot only when modal changes
    const modalSig = JSON.stringify({
      modal: state.modal,
      profile: state.modal === 'profile' ? state.profile : null,
      settings: state.modal === 'settings' ? state.settings : null,
    });
    if (modalSig !== this.lastModalSignature) {
      this.lastModalSignature = modalSig;
      const modalSlot = document.getElementById('app-modal-slot');
      if (modalSlot) modalSlot.innerHTML = renderModal(state);
    }

    // Update toast slot only when toast changes
    const toastSig = state.toast ? `${state.toast.id}_${state.toast.text}` : '';
    if (toastSig !== this.lastToastSignature) {
      this.lastToastSignature = toastSig;
      const toastSlot = document.getElementById('app-toast-slot');
      if (toastSlot) {
        toastSlot.innerHTML = state.toast
          ? `<div class="toast-float tone-${state.toast.tone}" role="status">${escapeHtml(state.toast.text)}</div>`
          : '';
      }
    }

    const fsModalHtml =
      state.view === 'science' && this.earthLabFullscreen
        ? renderScienceFullscreenModal(this.earthLabState)
        : state.view === 'world' && this.worldFullscreen
          ? renderWorldFullscreenModal(this.worldState)
          : state.view === 'cosmos' && this.cosmosFullscreen
            ? renderCosmosFullscreenModal(this.cosmosPageState)
            : '';

    this.destroyEarthLab();
    this.destroyWorldGlobe();
    this.destroySolarSystem();

    const mainSlot = document.getElementById('app-main-slot');
    if (mainSlot) mainSlot.innerHTML = mainHtml;

    const fsSlot = document.getElementById('app-fs-slot');
    if (fsSlot) fsSlot.innerHTML = fsModalHtml;

    if (state.view === 'science') {
      if (this.sciencePageState.subTab === 'lab') {
        this.mountEarthLab(state.settings.reducedMotion);
      }
      this.syncEarthQuizTimer();
      this.stopWorldQuizTimer();
      this.stopCosmosQuizTimer();
    } else if (state.view === 'world') {
      if (this.worldState.subTab === 'explore') {
        this.mountWorldGlobe(state.settings.reducedMotion, state.settings.eyeCareMode);
      }
      this.syncWorldQuizTimer();
      this.stopEarthQuizTimer();
      this.stopCosmosQuizTimer();
    } else if (state.view === 'cosmos') {
      if (this.cosmosPageState.subTab === 'explore') {
        this.mountSolarSystem(state.settings.reducedMotion, state.settings.eyeCareMode);
      }
      this.syncCosmosQuizTimer();
      this.stopEarthQuizTimer();
      this.stopWorldQuizTimer();
    } else {
      this.stopWorldQuizTimer();
      this.stopEarthQuizTimer();
      this.stopCosmosQuizTimer();
    }
  }

  private destroyWorldGlobe(): void {
    if (this.worldGlobeCtrl) {
      this.worldGlobeCtrl.destroy();
      this.worldGlobeCtrl = null;
    }
  }

  private mountWorldGlobe(reducedMotion: boolean, eyeCareMode: boolean): void {
    const canvas = document.getElementById('world-globe-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    this.worldGlobeCtrl = new WorldGlobeController(
      canvas,
      this.worldState.selectedCardId,
      (landmarkId) => {
        soundEngine.playSelect();
        this.selectWorldLandmarkInPlace(landmarkId, false);
      },
    );
    this.worldGlobeCtrl.setReducedMotion(reducedMotion);
    this.worldGlobeCtrl.setEyeCareMode(eyeCareMode);
    this.worldGlobeCtrl.setAutoRotate(this.worldState.autoRotate);
  }

  private selectWorldLandmarkInPlace(id: string, flyCamera: boolean): void {
    const explored = this.worldState.exploredIds.includes(id)
      ? this.worldState.exploredIds
      : [...this.worldState.exploredIds, id];

    this.worldState = {
      ...this.worldState,
      selectedCardId: id,
      exploredIds: explored,
      autoRotate: false,
    };

    if (flyCamera) {
      this.worldGlobeCtrl?.flyToLandmark(id);
    }

    const active = getActiveWorldItem(id);
    const spotlight = document.getElementById('world-spotlight-card');
    if (spotlight) {
      spotlight.innerHTML = renderWorldSpotlightCard(active, explored.length);
    }

    const autoBtn = document.getElementById('world-auto-btn');
    if (autoBtn) {
      autoBtn.classList.remove('active');
      autoBtn.textContent = '🔄 自转';
    }

    if (this.worldFullscreen) {
      const fsHud = document.getElementById('world-fs-hud-layer');
      if (fsHud) fsHud.innerHTML = renderWorldFullscreenHud(this.worldState);
    }

    // Update active highlight & explored badge on gallery cards without re-rendering 3D canvas!
    this.root.querySelectorAll<HTMLElement>('[data-world-card-id]').forEach((el) => {
      const cid = el.dataset.worldCardId;
      el.classList.toggle('expanded', cid === id);
      if (cid === id && !el.querySelector('.world-explored-pill')) {
        const thumbWrap = el.querySelector('.world-card-thumb-wrap');
        if (thumbWrap) {
          const pill = document.createElement('span');
          pill.className = 'world-explored-pill';
          pill.textContent = '✓ 已探索';
          thumbWrap.appendChild(pill);
        }
      }
    });
  }

  private updateEarthQuizStats(next: SciencePageState['quizStats']): void {
    const stamped = { ...next, updatedAt: Date.now() };
    this.sciencePageState = { ...this.sciencePageState, quizStats: stamped };
    void this.worldRepo.saveEarthQuizStats(stamped);
    this.onStateChange(this.store.getState());
  }

  private finishEarthQuizSession(): void {
    this.stopEarthQuizTimer();
    const prev = this.sciencePageState.quizStats;
    const sess = prev.activeSession;
    if (!sess) return;

    const { rank } = gradeEarthQuiz(sess.results, sess.questions.length);
    const rankOrder: Record<RankGrade, number> = { S: 4, A: 3, B: 2, C: 1 };
    const prevRank = prev.bestRanks[sess.tier];
    const bestRank =
      !prevRank || rankOrder[rank] > rankOrder[prevRank] ? rank : prevRank;
    const bestScore = Math.max(prev.bestScores[sess.tier] ?? 0, sess.score);

    soundEngine.playFanfare();
    this.fx?.burst('big');

    this.updateEarthQuizStats({
      ...prev,
      bestScores: { ...prev.bestScores, [sess.tier]: bestScore },
      bestRanks: { ...prev.bestRanks, [sess.tier]: bestRank },
      activeSession: { ...sess, status: 'summary' },
    });
  }

  private syncEarthQuizTimer(): void {
    const sess = this.sciencePageState.quizStats.activeSession;
    const shouldRun =
      this.store.getState().view === 'science' &&
      this.sciencePageState.subTab === 'arena' &&
      sess?.status === 'playing';

    if (!shouldRun) {
      this.stopEarthQuizTimer();
      return;
    }

    if (this.earthQuizTimer !== null) return;
    this.earthQuizLastTick = performance.now();
    this.earthQuizTimer = window.setInterval(() => {
      const cur = this.sciencePageState.quizStats.activeSession;
      if (
        !cur ||
        cur.status !== 'playing' ||
        this.store.getState().view !== 'science' ||
        this.sciencePageState.subTab !== 'arena'
      ) {
        this.stopEarthQuizTimer();
        return;
      }

      const nowPerf = performance.now();
      const delta = Math.min(1000, Math.max(0, Math.round(nowPerf - this.earthQuizLastTick)));
      this.earthQuizLastTick = nowPerf;

      if (cur.selectedOption !== null) return;

      const nextTotal = cur.totalElapsedMs + delta;
      const nextQ = cur.questionElapsedMs + delta;

      if (cur.timeLimitMs !== null && nextTotal >= cur.timeLimitMs) {
        cur.totalElapsedMs = cur.timeLimitMs;
        cur.questionElapsedMs = nextQ;
        this.finishEarthQuizSession();
        return;
      }

      cur.totalElapsedMs = nextTotal;
      cur.questionElapsedMs = nextQ;

      const timerText = document.getElementById('eq-timer-text');
      const timerPill = document.getElementById('eq-timer-pill');
      const clockMs =
        cur.timeLimitMs !== null ? Math.max(0, cur.timeLimitMs - nextTotal) : nextTotal;
      if (timerText) timerText.textContent = formatClock(clockMs);
      if (timerPill) {
        timerPill.classList.toggle('urgent', cur.timeLimitMs !== null && clockMs <= 15_000);
      }
    }, 250);
  }

  private stopEarthQuizTimer(): void {
    if (this.earthQuizTimer !== null) {
      window.clearInterval(this.earthQuizTimer);
      this.earthQuizTimer = null;
    }
  }

  private updateWorldQuizStats(next: WorldViewState['quizStats']): void {
    const stamped = { ...next, updatedAt: Date.now() };
    this.worldState = { ...this.worldState, quizStats: stamped };
    void this.worldRepo.saveWorldQuizStats(stamped);
    this.onStateChange(this.store.getState());
  }

  private finishWorldQuizSession(): void {
    this.stopWorldQuizTimer();
    const prev = this.worldState.quizStats;
    const sess = prev.activeSession;
    if (!sess) return;

    const { rank } = gradeWorldQuiz(sess.results, sess.questions.length);
    const rankOrder: Record<RankGrade, number> = { S: 4, A: 3, B: 2, C: 1 };
    const prevRank = prev.bestRanks[sess.tier];
    const bestRank =
      !prevRank || rankOrder[rank] > rankOrder[prevRank] ? rank : prevRank;
    const bestScore = Math.max(prev.bestScores[sess.tier] ?? 0, sess.score);

    soundEngine.playFanfare();
    this.fx?.burst('big');

    this.updateWorldQuizStats({
      ...prev,
      bestScores: { ...prev.bestScores, [sess.tier]: bestScore },
      bestRanks: { ...prev.bestRanks, [sess.tier]: bestRank },
      activeSession: { ...sess, status: 'summary' },
    });
  }

  private syncWorldQuizTimer(): void {
    const sess = this.worldState.quizStats.activeSession;
    const shouldRun =
      this.store.getState().view === 'world' &&
      this.worldState.subTab === 'arena' &&
      sess?.status === 'playing';

    if (!shouldRun) {
      this.stopWorldQuizTimer();
      return;
    }

    if (this.worldQuizTimer !== null) return;
    this.worldQuizLastTick = performance.now();
    this.worldQuizTimer = window.setInterval(() => {
      const cur = this.worldState.quizStats.activeSession;
      if (
        !cur ||
        cur.status !== 'playing' ||
        this.store.getState().view !== 'world' ||
        this.worldState.subTab !== 'arena'
      ) {
        this.stopWorldQuizTimer();
        return;
      }

      const nowPerf = performance.now();
      const delta = Math.min(1000, Math.max(0, Math.round(nowPerf - this.worldQuizLastTick)));
      this.worldQuizLastTick = nowPerf;

      // Pause clock while reading explanation after answering
      if (cur.selectedOption !== null) return;

      const nextTotal = cur.totalElapsedMs + delta;
      const nextQ = cur.questionElapsedMs + delta;

      if (cur.timeLimitMs !== null && nextTotal >= cur.timeLimitMs) {
        cur.totalElapsedMs = cur.timeLimitMs;
        cur.questionElapsedMs = nextQ;
        this.finishWorldQuizSession();
        return;
      }

      cur.totalElapsedMs = nextTotal;
      cur.questionElapsedMs = nextQ;

      const timerText = document.getElementById('wq-timer-text');
      const timerPill = document.getElementById('wq-timer-pill');
      const clockMs = cur.timeLimitMs !== null ? Math.max(0, cur.timeLimitMs - nextTotal) : nextTotal;
      if (timerText) timerText.textContent = formatClock(clockMs);
      if (timerPill) timerPill.classList.toggle('urgent', cur.timeLimitMs !== null && clockMs <= 15_000);
    }, 250);
  }

  private stopWorldQuizTimer(): void {
    if (this.worldQuizTimer !== null) {
      window.clearInterval(this.worldQuizTimer);
      this.worldQuizTimer = null;
    }
  }

  private setWorldFullscreen(next: boolean): void {
    soundEngine.playSelect();
    this.worldFullscreen = next;
    document.body.style.overflow = next ? 'hidden' : '';

    this.onStateChange(this.store.getState());

    if (next) {
      const wrapEl = document.getElementById('world-globe-wrap');
      void wrapEl?.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }

    window.requestAnimationFrame(() => this.worldGlobeCtrl?.forceResize());
  }

  private destroySolarSystem(): void {
    if (this.solarCtrl) {
      this.solarCtrl.destroy();
      this.solarCtrl = null;
    }
  }

  private mountSolarSystem(reducedMotion: boolean, eyeCareMode: boolean): void {
    const canvas = document.getElementById('cosmos-solar-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    this.solarCtrl = new SolarSystemController(
      canvas,
      this.cosmosPageState.selectedBodyId,
      (bodyId) => {
        soundEngine.playSelect();
        this.selectCosmosBodyInPlace(bodyId);
      },
    );
    this.solarCtrl.setPlaying(this.cosmosPageState.playing);
    this.solarCtrl.setSpeed(this.cosmosPageState.speed);
    this.solarCtrl.setTopDown(this.cosmosPageState.topDown);
    this.solarCtrl.setReducedMotion(reducedMotion);
    this.solarCtrl.setEyeCareMode(eyeCareMode);
  }

  private selectCosmosBodyInPlace(id: string): void {
    this.cosmosPageState = { ...this.cosmosPageState, selectedBodyId: id };
    this.solarCtrl?.setSelectedId(id);

    const active = getActiveSolarBody(id);
    const spotlight = document.getElementById('cosmos-spotlight-card');
    if (spotlight) {
      spotlight.innerHTML = renderCosmosSpotlightCard(active);
    }

    this.root
      .querySelectorAll<HTMLElement>('[data-action="cosmos-select-body"]')
      .forEach((el) => {
        if (el.classList.contains('city-pill')) {
          el.classList.toggle('active', el.dataset.id === id);
        }
      });

    if (this.cosmosFullscreen) {
      const fsHud = document.getElementById('cosmos-fs-hud-layer');
      if (fsHud) fsHud.innerHTML = renderCosmosFullscreenHud(this.cosmosPageState);
    }
  }

  private setCosmosFullscreen(next: boolean): void {
    soundEngine.playSelect();
    this.cosmosFullscreen = next;
    document.body.style.overflow = next ? 'hidden' : '';

    this.onStateChange(this.store.getState());

    if (next) {
      const wrapEl = document.getElementById('cosmos-solar-wrap');
      void wrapEl?.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }

    window.requestAnimationFrame(() => this.solarCtrl?.forceResize());
  }

  private updateCosmosQuizStats(next: CosmosPageState['quizStats']): void {
    const stamped = { ...next, updatedAt: Date.now() };
    this.cosmosPageState = { ...this.cosmosPageState, quizStats: stamped };
    void this.worldRepo.saveCosmosQuizStats(stamped);
    this.onStateChange(this.store.getState());
  }

  private finishCosmosQuizSession(): void {
    this.stopCosmosQuizTimer();
    const prev = this.cosmosPageState.quizStats;
    const sess = prev.activeSession;
    if (!sess) return;

    const { rank } = gradeCosmosQuiz(sess.results, sess.questions.length);
    const rankOrder: Record<RankGrade, number> = { S: 4, A: 3, B: 2, C: 1 };
    const prevRank = prev.bestRanks[sess.tier];
    const bestRank =
      !prevRank || rankOrder[rank] > rankOrder[prevRank] ? rank : prevRank;
    const bestScore = Math.max(prev.bestScores[sess.tier] ?? 0, sess.score);

    soundEngine.playFanfare();
    this.fx?.burst('big');

    this.updateCosmosQuizStats({
      ...prev,
      bestScores: { ...prev.bestScores, [sess.tier]: bestScore },
      bestRanks: { ...prev.bestRanks, [sess.tier]: bestRank },
      activeSession: { ...sess, status: 'summary' },
    });
  }

  private syncCosmosQuizTimer(): void {
    const sess = this.cosmosPageState.quizStats.activeSession;
    const shouldRun =
      this.store.getState().view === 'cosmos' &&
      this.cosmosPageState.subTab === 'arena' &&
      sess?.status === 'playing';

    if (!shouldRun) {
      this.stopCosmosQuizTimer();
      return;
    }

    if (this.cosmosQuizTimer !== null) return;
    this.cosmosQuizLastTick = performance.now();
    this.cosmosQuizTimer = window.setInterval(() => {
      const cur = this.cosmosPageState.quizStats.activeSession;
      if (
        !cur ||
        cur.status !== 'playing' ||
        this.store.getState().view !== 'cosmos' ||
        this.cosmosPageState.subTab !== 'arena'
      ) {
        this.stopCosmosQuizTimer();
        return;
      }

      const nowPerf = performance.now();
      const delta = Math.min(1000, Math.max(0, Math.round(nowPerf - this.cosmosQuizLastTick)));
      this.cosmosQuizLastTick = nowPerf;

      if (cur.selectedOption !== null) return;

      const nextTotal = cur.totalElapsedMs + delta;
      const nextQ = cur.questionElapsedMs + delta;

      if (cur.timeLimitMs !== null && nextTotal >= cur.timeLimitMs) {
        cur.totalElapsedMs = cur.timeLimitMs;
        cur.questionElapsedMs = nextQ;
        this.finishCosmosQuizSession();
        return;
      }

      cur.totalElapsedMs = nextTotal;
      cur.questionElapsedMs = nextQ;

      const timerText = document.getElementById('cq-timer-text');
      const timerPill = document.getElementById('cq-timer-pill');
      const clockMs =
        cur.timeLimitMs !== null ? Math.max(0, cur.timeLimitMs - nextTotal) : nextTotal;
      if (timerText) timerText.textContent = formatClock(clockMs);
      if (timerPill) {
        timerPill.classList.toggle('urgent', cur.timeLimitMs !== null && clockMs <= 15_000);
      }
    }, 250);
  }

  private stopCosmosQuizTimer(): void {
    if (this.cosmosQuizTimer !== null) {
      window.clearInterval(this.cosmosQuizTimer);
      this.cosmosQuizTimer = null;
    }
  }

  private destroyEarthLab(): void {
    if (this.earthLabCtrl) {
      this.earthLabCtrl.destroy();
      this.earthLabCtrl = null;
    }
  }

  private mountEarthLab(reducedMotion: boolean): void {
    const canvas = document.getElementById('earth-lab-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    this.earthLabCtrl = new EarthLabController(canvas, this.earthLabState, (next) => {
      const wasPlaying = this.earthLabState.playing;
      this.earthLabState = next;
      if (wasPlaying !== next.playing) {
        // User started dragging Earth directly -> update Play/Pause button label cleanly
        const playBtn = this.root.querySelector<HTMLElement>('[data-action="sci-toggle-play"]');
        if (playBtn) {
          playBtn.textContent = next.playing ? '⏸️ 暂停动画' : '▶️ 播放动画';
        }
      }
      this.patchScienceLiveDom();
    });
    this.earthLabCtrl.setReducedMotion(reducedMotion);
  }

  private patchScienceLiveDom(): void {
    const lab = this.earthLabState;
    const info = deriveEarthInfo(lab);

    if (lab.mode === 'daynight') {
      const sky = computeSkyStyle(info.localSolarHour);
      const skyWin = document.getElementById('sci-sky-window');
      const skyBadge = document.getElementById('sci-sky-badge');
      const skyCel = document.getElementById('sci-sky-celestial');
      const bjtInline = document.getElementById('sci-bjt-inline');
      const hourVal = document.getElementById('sci-hour-val');
      const hourSlider = document.getElementById('sci-hour-slider') as HTMLInputElement | null;

      if (skyWin) skyWin.style.background = sky.bg;
      if (skyBadge) {
        skyBadge.textContent = `${info.timeIcon} ${info.city.name}·${info.timePhase} · 当地太阳时 ${info.localSolarText}`;
      }
      if (bjtInline) bjtInline.textContent = info.beijingTimeText;
      if (skyCel) {
        skyCel.textContent = sky.celestialIcon;
        skyCel.style.left = `${sky.leftPct}%`;
        skyCel.style.bottom = `${sky.bottomPct}%`;
      }
      if (hourVal) hourVal.textContent = info.beijingTimeText;
      if (hourSlider && document.activeElement !== hourSlider) {
        hourSlider.value = lab.hour.toFixed(1);
      }
    } else {
      const northSeason = document.getElementById('sci-north-season');
      const northMeta = document.getElementById('sci-north-meta');
      const sunTimes = document.getElementById('sci-sun-times');
      const southSeason = document.getElementById('sci-south-season');
      const elevMeta = document.getElementById('sci-elev-meta');
      const monthVal = document.getElementById('sci-month-val');
      const termVal = document.getElementById('sci-term-val');
      const directVal = document.getElementById('sci-direct-val');
      const orbitVal = document.getElementById('sci-orbit-val');
      const tiltVal = document.getElementById('sci-tilt-val');
      const orbitSlider = document.getElementById('sci-orbit-slider') as HTMLInputElement | null;
      const tiltSlider = document.getElementById('sci-tilt-slider') as HTMLInputElement | null;

      if (northSeason) northSeason.textContent = `${info.northIcon} ${info.northSeason}`;
      if (northMeta) northMeta.textContent = `约 ${info.cityTempC}°C · 白昼 ${info.cityDaylightHours}h`;
      if (sunTimes) sunTimes.textContent = `日出 ${info.sunriseText} · 日落 ${info.sunsetText}`;
      if (southSeason) southSeason.textContent = `${info.southIcon} ${info.southSeason}`;
      if (elevMeta) elevMeta.textContent = `${info.city.name}正午太阳高度 ${info.noonElevationDeg}°`;
      if (monthVal) monthVal.textContent = info.monthLabel;
      if (termVal) termVal.textContent = info.solarTerm;
      if (directVal) directVal.textContent = info.sunDirectLabel;
      if (orbitVal) orbitVal.textContent = info.monthLabel;
      if (tiltVal) tiltVal.textContent = `${lab.tiltDeg.toFixed(1)}°`;
      if (orbitSlider && document.activeElement !== orbitSlider) {
        orbitSlider.value = String(Math.round(lab.orbitDeg));
      }
      if (tiltSlider && document.activeElement !== tiltSlider) {
        tiltSlider.value = String(lab.tiltDeg);
      }
    }

    const fsTelemetry = document.getElementById('sci-fs-telemetry');
    if (fsTelemetry) {
      fsTelemetry.textContent =
        lab.mode === 'daynight'
          ? `📍 中国·${info.city.name} ｜ ${info.timeIcon} ${info.timePhase} ｜ 北京时间 ${info.beijingTimeText} ｜ 当地太阳时 ${info.localSolarText}`
          : `📍 中国·${info.city.name} ｜ ${info.northIcon} ${info.northSeason}（约${info.cityTempC}°C · 白昼${info.cityDaylightHours}h）｜ ${info.monthLabel} · ${info.sunDirectLabel} ｜ 倾角 ${lab.tiltDeg.toFixed(1)}°`;
    }
    const fsSlider = document.getElementById('sci-fs-slider') as HTMLInputElement | null;
    if (fsSlider && document.activeElement !== fsSlider) {
      fsSlider.value =
        lab.mode === 'daynight' ? lab.hour.toFixed(1) : String(Math.round(lab.orbitDeg));
    }

    const mascotWrap = document.getElementById('sci-mascot-wrap');
    if (mascotWrap) {
      const targetText = lab.mode === 'daynight' ? info.dayNightTip : info.seasonTip;
      const textEl = mascotWrap.querySelector('.mascot-text');
      if (textEl && textEl.textContent !== targetText) {
        mascotWrap.innerHTML = renderMascotBar(
          lab.tiltDeg < 2 && lab.mode === 'seasons' ? 'celebrate' : 'happy',
          targetText,
          `📍 中国·${info.city.name}`,
        );
      }
    }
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
      case 'go-math24':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.store.navigate('math24');
        break;
      case 'portal-quick-math-comp':
        this.confirmResetArmed = false;
        this.store.setMode('competition');
        this.store.navigate('math24');
        break;
      case 'portal-go-science-daynight':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.earthLabState = { ...this.earthLabState, mode: 'daynight', playing: true };
        this.sciencePageState = { ...this.sciencePageState, subTab: 'lab' };
        this.store.navigate('science');
        break;
      case 'portal-go-science-seasons':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.earthLabState = { ...this.earthLabState, mode: 'seasons', playing: true };
        this.sciencePageState = { ...this.sciencePageState, subTab: 'lab' };
        this.store.navigate('science');
        break;
      case 'portal-go-science-arena':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.sciencePageState = { ...this.sciencePageState, subTab: 'arena' };
        this.store.navigate('science');
        break;
      case 'portal-go-world-explore':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.worldState = { ...this.worldState, subTab: 'explore' };
        this.store.navigate('world');
        break;
      case 'portal-go-world-arena':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.worldState = { ...this.worldState, subTab: 'arena' };
        this.store.navigate('world');
        break;
      case 'portal-go-cosmos-explore':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.cosmosPageState = { ...this.cosmosPageState, subTab: 'explore' };
        this.store.navigate('cosmos');
        break;
      case 'portal-go-cosmos-arena':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.cosmosPageState = { ...this.cosmosPageState, subTab: 'arena' };
        this.store.navigate('cosmos');
        break;
      case 'go-science':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.store.navigate('science');
        break;
      case 'go-world':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.store.navigate('world');
        break;
      case 'go-cosmos':
        this.confirmResetArmed = false;
        soundEngine.playSelect();
        this.store.navigate('cosmos');
        break;
      case 'cosmos-set-subtab': {
        const subTab = actionEl.dataset.subtab as CosmosSubTab | undefined;
        if (subTab) {
          soundEngine.playSelect();
          this.cosmosPageState = { ...this.cosmosPageState, subTab };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'cosmos-select-body': {
        const id = actionEl.dataset.id;
        if (id) {
          soundEngine.playOperator('+');
          this.selectCosmosBodyInPlace(id);
        }
        break;
      }
      case 'cosmos-toggle-play': {
        soundEngine.playSelect();
        const nextPlaying = !this.cosmosPageState.playing;
        this.cosmosPageState = { ...this.cosmosPageState, playing: nextPlaying };
        this.solarCtrl?.setPlaying(nextPlaying);
        const playBtn = document.getElementById('cosmos-play-btn');
        if (playBtn) playBtn.textContent = nextPlaying ? '⏸️ 暂停' : '▶️ 播放';
        if (this.cosmosFullscreen) {
          const fsHud = document.getElementById('cosmos-fs-hud-layer');
          if (fsHud) fsHud.innerHTML = renderCosmosFullscreenHud(this.cosmosPageState);
        }
        break;
      }
      case 'cosmos-toggle-view': {
        soundEngine.playSelect();
        const nextTopDown = !this.cosmosPageState.topDown;
        this.cosmosPageState = { ...this.cosmosPageState, topDown: nextTopDown };
        this.solarCtrl?.setTopDown(nextTopDown);
        const viewBtn = document.getElementById('cosmos-view-btn');
        if (viewBtn) viewBtn.textContent = nextTopDown ? '📐 3D倾斜' : '🔭 俯视';
        if (this.cosmosFullscreen) {
          const fsHud = document.getElementById('cosmos-fs-hud-layer');
          if (fsHud) fsHud.innerHTML = renderCosmosFullscreenHud(this.cosmosPageState);
        }
        break;
      }
      case 'cosmos-set-speed': {
        const spd = Number(actionEl.dataset.value);
        if (Number.isFinite(spd) && spd > 0) {
          soundEngine.playSelect();
          this.cosmosPageState = { ...this.cosmosPageState, speed: spd };
          this.solarCtrl?.setSpeed(spd);
          this.root
            .querySelectorAll<HTMLElement>('[data-action="cosmos-set-speed"]')
            .forEach((el) => {
              el.classList.toggle('active-chip', Number(el.dataset.value) === spd);
            });
          if (this.cosmosFullscreen) {
            const fsHud = document.getElementById('cosmos-fs-hud-layer');
            if (fsHud) fsHud.innerHTML = renderCosmosFullscreenHud(this.cosmosPageState);
          }
        }
        break;
      }
      case 'cosmos-toggle-fullscreen':
        this.setCosmosFullscreen(!this.cosmosFullscreen);
        break;
      case 'cq-select-mode': {
        const mode = actionEl.dataset.mode as CosmosQuizMode | undefined;
        if (mode) {
          soundEngine.playSelect();
          this.cosmosPageState = { ...this.cosmosPageState, quizMode: mode };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'cq-select-tier': {
        const tier = actionEl.dataset.tier as CosmosQuizTier | undefined;
        if (tier) {
          soundEngine.playSelect();
          this.cosmosPageState = { ...this.cosmosPageState, quizTier: tier };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'cq-start': {
        soundEngine.playMerge('+');
        const session = generateCosmosQuizSession({
          mode: this.cosmosPageState.quizMode,
          tier: this.cosmosPageState.quizTier,
        });
        this.updateCosmosQuizStats({
          ...this.cosmosPageState.quizStats,
          activeSession: session,
        });
        break;
      }
      case 'cq-start-review': {
        soundEngine.playMerge('+');
        const session = generateCosmosQuizSession({
          mode: 'training',
          tier: this.cosmosPageState.quizTier,
          reviewIds: this.cosmosPageState.quizStats.wrongQuestionIds,
        });
        this.updateCosmosQuizStats({
          ...this.cosmosPageState.quizStats,
          activeSession: session,
        });
        break;
      }
      case 'cq-hint': {
        const sess = this.cosmosPageState.quizStats.activeSession;
        if (sess && sess.status === 'playing' && sess.selectedOption === null) {
          soundEngine.playSelect();
          this.updateCosmosQuizStats({
            ...this.cosmosPageState.quizStats,
            activeSession: { ...sess, showHint: true },
          });
        }
        break;
      }
      case 'cq-answer': {
        const idx = Number(actionEl.dataset.idx);
        const sess = this.cosmosPageState.quizStats.activeSession;
        if (
          !sess ||
          sess.status !== 'playing' ||
          sess.selectedOption !== null ||
          !Number.isInteger(idx)
        ) {
          break;
        }
        const q = sess.questions[sess.currentIndex];
        if (!q) break;

        const isCorrect = idx === q.correctIndex;
        const nextCombo = isCorrect ? sess.combo + 1 : 0;
        const nextMaxCombo = Math.max(sess.maxCombo, nextCombo);
        const points = scoreCosmosQuizAnswer({
          tier: sess.tier,
          mode: sess.mode,
          isCorrect,
          elapsedMs: sess.questionElapsedMs,
          comboAfter: nextCombo,
          usedHint: sess.showHint,
        });

        const rec: CosmosQuizRecord = {
          questionId: q.id,
          selectedIndex: idx,
          isCorrect,
          elapsedMs: sess.questionElapsedMs,
          pointsEarned: points,
        };

        const prevStats = this.cosmosPageState.quizStats;
        const wrongSet = new Set(prevStats.wrongQuestionIds);
        if (isCorrect) {
          wrongSet.delete(q.id);
          soundEngine.playSolved();
          this.fx?.burst('small');
        } else {
          wrongSet.add(q.id);
          soundEngine.playWrong();
        }

        this.updateCosmosQuizStats({
          ...prevStats,
          totalAnswered: prevStats.totalAnswered + 1,
          totalCorrect: prevStats.totalCorrect + (isCorrect ? 1 : 0),
          wrongQuestionIds: Array.from(wrongSet),
          activeSession: {
            ...sess,
            selectedOption: idx,
            score: sess.score + points,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            results: [...sess.results, rec],
          },
        });
        break;
      }
      case 'cq-next': {
        const sess = this.cosmosPageState.quizStats.activeSession;
        if (!sess || sess.status !== 'playing') break;
        if (sess.currentIndex >= sess.questions.length - 1) {
          this.finishCosmosQuizSession();
        } else {
          soundEngine.playSelect();
          this.updateCosmosQuizStats({
            ...this.cosmosPageState.quizStats,
            activeSession: {
              ...sess,
              currentIndex: sess.currentIndex + 1,
              selectedOption: null,
              showHint: false,
              questionElapsedMs: 0,
            },
          });
        }
        break;
      }
      case 'cq-exit':
      case 'cq-back-lobby': {
        soundEngine.playUndo();
        this.stopCosmosQuizTimer();
        this.updateCosmosQuizStats({
          ...this.cosmosPageState.quizStats,
          activeSession: null,
        });
        break;
      }
      case 'cq-view-solar': {
        const id = actionEl.dataset.id;
        if (id) {
          soundEngine.playOperator('+');
          this.cosmosPageState = {
            ...this.cosmosPageState,
            subTab: 'explore',
            selectedBodyId: id,
          };
          this.onStateChange(this.store.getState());
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        break;
      }
      case 'world-set-milestone': {
        const id = actionEl.dataset.id;
        if (id) {
          soundEngine.playSelect();
          this.worldState = { ...this.worldState, activeMilestoneId: id };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'world-set-cat': {
        const cat = actionEl.dataset.cat as WorldCategory | undefined;
        if (cat) {
          soundEngine.playSelect();
          this.worldState = { ...this.worldState, category: cat };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'world-fly-to': {
        const id = actionEl.dataset.id;
        if (id) {
          soundEngine.playOperator('+');
          this.selectWorldLandmarkInPlace(id, true);
          if (!this.worldFullscreen && actionEl.classList.contains('world-card-trigger')) {
            document.getElementById('world-globe-wrap')?.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }
        }
        break;
      }
      case 'world-toggle-rotate': {
        soundEngine.playSelect();
        const nextAuto = !this.worldState.autoRotate;
        this.worldState = { ...this.worldState, autoRotate: nextAuto };
        this.worldGlobeCtrl?.setAutoRotate(nextAuto);
        const btn = document.getElementById('world-auto-btn');
        if (btn) {
          btn.classList.toggle('active', nextAuto);
          btn.textContent = nextAuto ? '⏸️ 停转' : '🔄 自转';
        }
        break;
      }
      case 'world-zoom-in':
        soundEngine.playSelect();
        this.worldGlobeCtrl?.adjustZoom(0.14);
        break;
      case 'world-zoom-out':
        soundEngine.playSelect();
        this.worldGlobeCtrl?.adjustZoom(-0.14);
        break;
      case 'world-toggle-fullscreen':
        this.setWorldFullscreen(!this.worldFullscreen);
        break;
      case 'world-set-comp': {
        const comp = actionEl.dataset.comp as ComparisonGroup['id'] | undefined;
        if (comp) {
          soundEngine.playSelect();
          this.worldState = { ...this.worldState, activeComparisonId: comp };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'world-set-subtab': {
        const subTab = actionEl.dataset.subtab as WorldSubTab | undefined;
        if (subTab) {
          soundEngine.playSelect();
          this.worldState = { ...this.worldState, subTab };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'wq-select-mode': {
        const mode = actionEl.dataset.mode as WorldQuizMode | undefined;
        if (mode) {
          soundEngine.playSelect();
          this.worldState = { ...this.worldState, quizMode: mode };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'wq-select-tier': {
        const tier = actionEl.dataset.tier as WorldQuizTier | undefined;
        if (tier) {
          soundEngine.playSelect();
          this.worldState = { ...this.worldState, quizTier: tier };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'wq-start': {
        soundEngine.playMerge('+');
        const session = generateWorldQuizSession({
          mode: this.worldState.quizMode,
          tier: this.worldState.quizTier,
        });
        this.updateWorldQuizStats({ ...this.worldState.quizStats, activeSession: session });
        break;
      }
      case 'wq-start-review': {
        soundEngine.playMerge('+');
        const session = generateWorldQuizSession({
          mode: 'training',
          tier: this.worldState.quizTier,
          reviewIds: this.worldState.quizStats.wrongQuestionIds,
        });
        this.updateWorldQuizStats({ ...this.worldState.quizStats, activeSession: session });
        break;
      }
      case 'wq-hint': {
        const sess = this.worldState.quizStats.activeSession;
        if (sess && sess.status === 'playing' && sess.selectedOption === null) {
          soundEngine.playSelect();
          this.updateWorldQuizStats({
            ...this.worldState.quizStats,
            activeSession: { ...sess, showHint: true },
          });
        }
        break;
      }
      case 'wq-answer': {
        const idx = Number(actionEl.dataset.idx);
        const sess = this.worldState.quizStats.activeSession;
        if (!sess || sess.status !== 'playing' || sess.selectedOption !== null || !Number.isInteger(idx)) {
          break;
        }
        const q = sess.questions[sess.currentIndex];
        if (!q) break;

        const isCorrect = idx === q.correctIndex;
        const nextCombo = isCorrect ? sess.combo + 1 : 0;
        const nextMaxCombo = Math.max(sess.maxCombo, nextCombo);
        const points = scoreWorldQuizAnswer({
          tier: sess.tier,
          mode: sess.mode,
          isCorrect,
          elapsedMs: sess.questionElapsedMs,
          comboAfter: nextCombo,
          usedHint: sess.showHint,
        });

        const rec: WorldQuizRecord = {
          questionId: q.id,
          selectedIndex: idx,
          isCorrect,
          elapsedMs: sess.questionElapsedMs,
          pointsEarned: points,
        };

        const prevStats = this.worldState.quizStats;
        const wrongSet = new Set(prevStats.wrongQuestionIds);
        if (isCorrect) {
          wrongSet.delete(q.id);
          soundEngine.playSolved();
          this.fx?.burst('small');
        } else {
          wrongSet.add(q.id);
          soundEngine.playWrong();
        }

        this.updateWorldQuizStats({
          ...prevStats,
          totalAnswered: prevStats.totalAnswered + 1,
          totalCorrect: prevStats.totalCorrect + (isCorrect ? 1 : 0),
          wrongQuestionIds: Array.from(wrongSet),
          activeSession: {
            ...sess,
            selectedOption: idx,
            score: sess.score + points,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            results: [...sess.results, rec],
          },
        });
        break;
      }
      case 'wq-next': {
        const sess = this.worldState.quizStats.activeSession;
        if (!sess || sess.status !== 'playing') break;
        if (sess.currentIndex >= sess.questions.length - 1) {
          this.finishWorldQuizSession();
        } else {
          soundEngine.playSelect();
          this.updateWorldQuizStats({
            ...this.worldState.quizStats,
            activeSession: {
              ...sess,
              currentIndex: sess.currentIndex + 1,
              selectedOption: null,
              showHint: false,
              questionElapsedMs: 0,
            },
          });
        }
        break;
      }
      case 'wq-exit':
      case 'wq-back-lobby': {
        soundEngine.playUndo();
        this.stopWorldQuizTimer();
        this.updateWorldQuizStats({ ...this.worldState.quizStats, activeSession: null });
        break;
      }
      case 'wq-view-on-globe': {
        const id = actionEl.dataset.id;
        if (id) {
          soundEngine.playOperator('+');
          const explored = this.worldState.exploredIds.includes(id)
            ? this.worldState.exploredIds
            : [...this.worldState.exploredIds, id];
          this.worldState = {
            ...this.worldState,
            subTab: 'explore',
            selectedCardId: id,
            exploredIds: explored,
          };
          this.onStateChange(this.store.getState());
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        break;
      }
      case 'go-archive':
        this.confirmResetArmed = false;
        this.store.navigate('archive');
        break;
      case 'sci-set-mode': {
        const mode = actionEl.dataset.mode as EarthLabMode | undefined;
        if (mode) {
          soundEngine.playSelect();
          this.earthLabState = { ...this.earthLabState, mode, playing: true };
          this.syncScienceUpdate(true);
        }
        break;
      }
      case 'sci-set-city': {
        const cityId = actionEl.dataset.city;
        if (cityId) {
          soundEngine.playSelect();
          this.earthLabState = { ...this.earthLabState, cityId };
          this.syncScienceUpdate(true);
        }
        break;
      }
      case 'sci-toggle-play':
        soundEngine.playSelect();
        this.earthLabState = { ...this.earthLabState, playing: !this.earthLabState.playing };
        this.syncScienceUpdate(true);
        break;
      case 'sci-set-speed': {
        const spd = Number(actionEl.dataset.value);
        if (Number.isFinite(spd) && spd > 0) {
          soundEngine.playSelect();
          this.earthLabState = { ...this.earthLabState, speed: spd };
          this.syncScienceUpdate(true);
        }
        break;
      }
      case 'sci-toggle-rays':
        soundEngine.playSelect();
        this.earthLabState = { ...this.earthLabState, showRays: !this.earthLabState.showRays };
        this.syncScienceUpdate(true);
        break;
      case 'sci-toggle-guides':
        soundEngine.playSelect();
        this.earthLabState = { ...this.earthLabState, showGuides: !this.earthLabState.showGuides };
        this.syncScienceUpdate(true);
        break;
      case 'sci-set-hour': {
        const hr = Number(actionEl.dataset.value);
        if (Number.isFinite(hr)) {
          soundEngine.playOperator('+');
          this.earthLabState = { ...this.earthLabState, hour: hr, playing: false };
          this.earthLabCtrl?.setState(this.earthLabState);
          this.patchScienceLiveDom();
          const playBtn = this.root.querySelector<HTMLElement>('[data-action="sci-toggle-play"]');
          if (playBtn) playBtn.textContent = this.earthLabFullscreen ? '▶️ 播放' : '▶️ 播放动画';
        }
        break;
      }
      case 'sci-set-orbit': {
        const deg = Number(actionEl.dataset.value);
        if (Number.isFinite(deg)) {
          soundEngine.playOperator('*');
          this.earthLabState = { ...this.earthLabState, orbitDeg: deg, playing: false };
          this.earthLabCtrl?.setState(this.earthLabState);
          this.patchScienceLiveDom();
          const playBtn = this.root.querySelector<HTMLElement>('[data-action="sci-toggle-play"]');
          if (playBtn) playBtn.textContent = this.earthLabFullscreen ? '▶️ 播放' : '▶️ 播放动画';
        }
        break;
      }
      case 'sci-toggle-fullscreen':
        this.setEarthLabFullscreen(!this.earthLabFullscreen);
        break;
      case 'sci-set-tilt': {
        const tilt = Number(actionEl.dataset.value);
        if (Number.isFinite(tilt)) {
          soundEngine.playMerge('+');
          this.earthLabState = { ...this.earthLabState, tiltDeg: tilt };
          this.earthLabCtrl?.setState(this.earthLabState);
          this.patchScienceLiveDom();
          if (this.earthLabFullscreen) {
            this.refreshFullscreenHudInPlace();
          }
        }
        break;
      }
      case 'sci-set-subtab': {
        const subTab = actionEl.dataset.subtab as ScienceSubTab | undefined;
        if (subTab) {
          soundEngine.playSelect();
          this.sciencePageState = { ...this.sciencePageState, subTab };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'eq-select-mode': {
        const mode = actionEl.dataset.mode as EarthQuizMode | undefined;
        if (mode) {
          soundEngine.playSelect();
          this.sciencePageState = { ...this.sciencePageState, quizMode: mode };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'eq-select-tier': {
        const tier = actionEl.dataset.tier as EarthQuizTier | undefined;
        if (tier) {
          soundEngine.playSelect();
          this.sciencePageState = { ...this.sciencePageState, quizTier: tier };
          this.onStateChange(this.store.getState());
        }
        break;
      }
      case 'eq-start': {
        soundEngine.playMerge('+');
        const session = generateEarthQuizSession({
          mode: this.sciencePageState.quizMode,
          tier: this.sciencePageState.quizTier,
        });
        this.updateEarthQuizStats({
          ...this.sciencePageState.quizStats,
          activeSession: session,
        });
        break;
      }
      case 'eq-start-review': {
        soundEngine.playMerge('+');
        const session = generateEarthQuizSession({
          mode: 'training',
          tier: this.sciencePageState.quizTier,
          reviewIds: this.sciencePageState.quizStats.wrongQuestionIds,
        });
        this.updateEarthQuizStats({
          ...this.sciencePageState.quizStats,
          activeSession: session,
        });
        break;
      }
      case 'eq-hint': {
        const sess = this.sciencePageState.quizStats.activeSession;
        if (sess && sess.status === 'playing' && sess.selectedOption === null) {
          soundEngine.playSelect();
          this.updateEarthQuizStats({
            ...this.sciencePageState.quizStats,
            activeSession: { ...sess, showHint: true },
          });
        }
        break;
      }
      case 'eq-answer': {
        const idx = Number(actionEl.dataset.idx);
        const sess = this.sciencePageState.quizStats.activeSession;
        if (!sess || sess.status !== 'playing' || sess.selectedOption !== null || !Number.isInteger(idx)) {
          break;
        }
        const q = sess.questions[sess.currentIndex];
        if (!q) break;

        const isCorrect = idx === q.correctIndex;
        const nextCombo = isCorrect ? sess.combo + 1 : 0;
        const nextMaxCombo = Math.max(sess.maxCombo, nextCombo);
        const points = scoreEarthQuizAnswer({
          tier: sess.tier,
          mode: sess.mode,
          isCorrect,
          elapsedMs: sess.questionElapsedMs,
          comboAfter: nextCombo,
          usedHint: sess.showHint,
        });

        const rec: EarthQuizRecord = {
          questionId: q.id,
          selectedIndex: idx,
          isCorrect,
          elapsedMs: sess.questionElapsedMs,
          pointsEarned: points,
        };

        const prevStats = this.sciencePageState.quizStats;
        const wrongSet = new Set(prevStats.wrongQuestionIds);
        if (isCorrect) {
          wrongSet.delete(q.id);
          soundEngine.playSolved();
          this.fx?.burst('small');
        } else {
          wrongSet.add(q.id);
          soundEngine.playWrong();
        }

        this.updateEarthQuizStats({
          ...prevStats,
          totalAnswered: prevStats.totalAnswered + 1,
          totalCorrect: prevStats.totalCorrect + (isCorrect ? 1 : 0),
          wrongQuestionIds: Array.from(wrongSet),
          activeSession: {
            ...sess,
            selectedOption: idx,
            score: sess.score + points,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            results: [...sess.results, rec],
          },
        });
        break;
      }
      case 'eq-next': {
        const sess = this.sciencePageState.quizStats.activeSession;
        if (!sess || sess.status !== 'playing') break;
        if (sess.currentIndex >= sess.questions.length - 1) {
          this.finishEarthQuizSession();
        } else {
          soundEngine.playSelect();
          this.updateEarthQuizStats({
            ...this.sciencePageState.quizStats,
            activeSession: {
              ...sess,
              currentIndex: sess.currentIndex + 1,
              selectedOption: null,
              showHint: false,
              questionElapsedMs: 0,
            },
          });
        }
        break;
      }
      case 'eq-exit':
      case 'eq-back-lobby': {
        soundEngine.playUndo();
        this.stopEarthQuizTimer();
        this.updateEarthQuizStats({
          ...this.sciencePageState.quizStats,
          activeSession: null,
        });
        break;
      }
      case 'eq-verify-3d': {
        const qid = actionEl.dataset.qid;
        const q = EARTH_QUESTION_BANK.find((item) => item.id === qid);
        if (q) {
          soundEngine.playOperator('+');
          const p = q.demoPreset;
          this.earthLabState = {
            ...this.earthLabState,
            mode: p.mode,
            cityId: p.cityId ?? this.earthLabState.cityId,
            hour: p.hour ?? this.earthLabState.hour,
            orbitDeg: p.orbitDeg ?? this.earthLabState.orbitDeg,
            tiltDeg: p.tiltDeg ?? 23.5,
            playing: false,
          };
          this.sciencePageState = { ...this.sciencePageState, subTab: 'lab' };
          this.onStateChange(this.store.getState());
          this.store.showToast('🔬 已为你定位到对应的 3D 天文实验时刻！', 'success');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        break;
      }
      case 'pause-to-home':
        this.store.navigate('math24');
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
      case 'toggle-eye-care': {
        const next = !this.store.getState().settings.eyeCareMode;
        void this.store.updateSettings({ eyeCareMode: next });
        this.store.showToast(
          next ? '🌿 已开启护眼模式（豆沙绿低蓝光 · 柔光防闪烁）' : '🌌 已切换回深空宇宙模式',
          'success',
        );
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

  private handleInput = (e: Event): void => {
    const input = e.target as HTMLInputElement | null;
    if (!input) return;
    const field = input.dataset.scienceInput;
    if (!field) return;

    const val = Number(input.value);
    if (!Number.isFinite(val)) return;

    if (field === 'hour') {
      this.earthLabState = { ...this.earthLabState, hour: val, playing: false };
    } else if (field === 'orbitDeg') {
      this.earthLabState = { ...this.earthLabState, orbitDeg: val, playing: false };
    } else if (field === 'tiltDeg') {
      this.earthLabState = { ...this.earthLabState, tiltDeg: val };
    }

    this.earthLabCtrl?.setState(this.earthLabState);
    this.patchScienceLiveDom();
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

  /**
   * When inside element fullscreen, update canvas & HUD in-place so the browser
   * NEVER drops native element fullscreen when switching modes or cities!
   */
  private syncScienceUpdate(refreshHud: boolean): void {
    if (this.earthLabFullscreen) {
      this.earthLabCtrl?.setState(this.earthLabState);
      if (refreshHud) {
        this.refreshFullscreenHudInPlace();
      } else {
        this.patchScienceLiveDom();
      }
      return;
    }
    this.onStateChange(this.store.getState());
  }

  private refreshFullscreenHudInPlace(): void {
    const hudLayer = document.getElementById('earth-fs-hud-layer');
    if (hudLayer) {
      hudLayer.innerHTML = renderScienceFullscreenHud(this.earthLabState);
    }
  }

  private setEarthLabFullscreen(next: boolean): void {
    soundEngine.playSelect();
    this.earthLabFullscreen = next;
    document.body.style.overflow = next ? 'hidden' : '';

    // Synchronously render so #earth-canvas-wrap is mounted at top level outside glass-panel
    this.onStateChange(this.store.getState());

    if (next) {
      // Request native fullscreen strictly on the animation container element itself!
      const wrapEl = document.getElementById('earth-canvas-wrap');
      void wrapEl?.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }

    window.requestAnimationFrame(() => this.earthLabCtrl?.forceResize());
  }

  private handleFullscreenChange = (): void => {
    if (!document.fullscreenElement && this.earthLabFullscreen) {
      this.earthLabFullscreen = false;
      document.body.style.overflow = '';
      this.onStateChange(this.store.getState());
    }
    if (!document.fullscreenElement && this.worldFullscreen) {
      this.worldFullscreen = false;
      document.body.style.overflow = '';
      this.onStateChange(this.store.getState());
    }
    if (!document.fullscreenElement && this.cosmosFullscreen) {
      this.cosmosFullscreen = false;
      document.body.style.overflow = '';
      this.onStateChange(this.store.getState());
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const state = this.store.getState();

    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape' && this.earthLabFullscreen) {
      this.setEarthLabFullscreen(false);
      return;
    }
    if (e.key === 'Escape' && this.worldFullscreen) {
      this.setWorldFullscreen(false);
      return;
    }
    if (e.key === 'Escape' && this.cosmosFullscreen) {
      this.setCosmosFullscreen(false);
      return;
    }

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
