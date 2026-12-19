<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import { useMath24Store } from '@/stores/useMath24Store';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import GameCompletionOverlay from '../GameCompletionOverlay.vue';
import { validateFallingProgress, type FallingProgress } from '@/core/games/arcadeProgress';
import {
  createFallingGame,
  FALLING_COLS,
  FALLING_HIDDEN_ROWS,
  FALLING_LOCK_DELAY_MS,
  FALLING_LOCK_RESET_LIMIT,
  FALLING_ROWS,
  FALLING_VISIBLE_ROWS,
  fallingCells,
  fallingGhostY,
  fallingIntervalMs,
  fallingPieceValue,
  fallingPreviewCells,
  hardDropFalling,
  holdFalling,
  isFallingGrounded,
  lockFalling,
  moveFalling,
  rotateFalling,
  type FallingDifficulty,
  type FallingLockResult,
  type FallingPieceType,
  type FallingState,
} from '@/core/games/falling';

const emit = defineEmits<{
  status: [
    payload: {
      score?: number;
      moves?: number;
      playing?: boolean;
      label?: string;
      elapsedSeconds?: number;
      restored?: boolean;
      difficulty?: ArcadeDifficulty;
    },
  ];
  result: [result: { won: boolean; score?: number; moves?: number; difficulty?: ArcadeDifficulty }];
  'new-game': [];
  leave: [];
}>();

const DIFFICULTY_OPTIONS: readonly {
  id: FallingDifficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '慢慢掉', hint: '预览 2 个 · 适合第一次玩', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '正常速', hint: '预览 1 个 · 主力档', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '掉得快', hint: '预览 1 个 · 高手挑战', icon: 'flame' },
];

const confirm = useArcadeConfirm();
const math24 = useMath24Store();
const progress = useArcadeProgress<FallingProgress>('falling', validateFallingProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<FallingDifficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<FallingState>(restoredData?.state ?? createFallingGame(Date.now(), 'easy'));
const resultEmitted = ref(restoredData?.resultEmitted ?? false);
const overlay = ref(false);
// 实时游戏恢复/首次引导后先暂停，点继续才下落，防没反应过来块就掉下去。
const paused = ref(restoredData !== undefined);
const pauseText = ref(restoredData !== undefined ? '已恢复上次进度，点任意处继续' : '暂停中，点任意处继续');
const clearing = ref<{ rows: number[]; placedBoard: number[] } | null>(null);
const floaters = ref<{ id: number; text: string }[]>([]);
const shaking = ref(false);
const particleLayer = ref<HTMLElement | null>(null);
const boardEl = ref<HTMLElement | null>(null);
const lockedCells = ref<Set<number>>(new Set());
const trailCells = ref<Set<string>>(new Set());
const trailValue = ref(0);
const dropShifts = ref<number[] | null>(null);
const dropStarting = ref(false);
const spawning = ref(false);

let rafId = 0;
let lastTs = 0;
let gravityAcc = 0;
let lockElapsed = 0;
let lockResets = 0;
let softHeld = false;
let clearTimer = 0;
let overlayTimer = 0;
let floaterSeq = 0;
const pendingActions: string[] = [];
const dasTimers: number[] = [];
let lockTimer = 0;
let trailTimer = 0;
let spawnTimer = 0;
let dropTimer = 0;
let dropShiftTimer = 0;
let flipSnapshot: { active: DOMRect[]; ghost: DOMRect[] } | null = null;
const heldDirs: ('left' | 'right')[] = [];
let dasTimer = 0;
let arrTimer = 0;
let dasDir: '' | 'left' | 'right' = '';

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const previewCount = computed(() => (difficulty.value === 'easy' ? 2 : 1));
const nextPieces = computed(() => state.value.queue.slice(0, previewCount.value));
const stackHigh = computed(() =>
  state.value.board.some((cell, index) => cell !== 0 && Math.floor(index / FALLING_COLS) < FALLING_HIDDEN_ROWS + 5),
);
const canPlay = computed(
  () => started.value && !paused.value && !overlay.value && !clearing.value && !state.value.over,
);
const grounded = computed(() => started.value && !state.value.over && isFallingGrounded(state.value));

function reducedMotion(): boolean {
  return (
    document.body.classList.contains('reduced-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

// 活动块/影子按格子重建，DOM 节点会换；用 FLIP 从旧位置滑到新位置。
function captureFlip(): void {
  const board = boardEl.value;
  if (!board || reducedMotion()) return;
  flipSnapshot = {
    active: [...board.querySelectorAll<HTMLElement>('.falling-cell.is-active')].map((el) => el.getBoundingClientRect()),
    ghost: [...board.querySelectorAll<HTMLElement>('.falling-cell.is-ghost')].map((el) => el.getBoundingClientRect()),
  };
}

function animateFlip(board: HTMLElement, selector: string, rects: DOMRect[]): void {
  if (!rects.length) return;
  board.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    const rect = el.getBoundingClientRect();
    let best = rects[0]!;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const old of rects) {
      const dist = (old.left - rect.left) ** 2 + (old.top - rect.top) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = old;
      }
    }
    const dx = best.left - rect.left;
    const dy = best.top - rect.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], {
      duration: 70,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
  });
}

function playFlip(): void {
  const snapshot = flipSnapshot;
  flipSnapshot = null;
  const board = boardEl.value;
  if (!snapshot || !board) return;
  animateFlip(board, '.falling-cell.is-active', snapshot.active);
  animateFlip(board, '.falling-cell.is-ghost', snapshot.ghost);
}

function rowDropShifts(clearedRows: number[]): number[] {
  const shifts: number[] = [];
  let kept = 0;
  for (let oldRow = 0; oldRow < FALLING_ROWS; oldRow += 1) {
    if (clearedRows.includes(oldRow)) continue;
    shifts[kept] = oldRow - kept;
    kept += 1;
  }
  return shifts;
}

function playRowDrop(clearedRows: number[]): number {
  if (reducedMotion()) return 0;
  dropShifts.value = rowDropShifts(clearedRows);
  dropStarting.value = true;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      dropStarting.value = false;
      if (dropShiftTimer) window.clearTimeout(dropShiftTimer);
      dropShiftTimer = window.setTimeout(() => {
        dropShifts.value = null;
      }, 220);
    });
  });
  return 220;
}

function spawnNewPiece(): void {
  if (reducedMotion()) return;
  spawning.value = true;
  if (spawnTimer) window.clearTimeout(spawnTimer);
  spawnTimer = window.setTimeout(() => {
    spawning.value = false;
  }, 180);
}

function flashLocked(indices: number[]): void {
  if (reducedMotion()) return;
  lockedCells.value = new Set(indices);
  if (lockTimer) window.clearTimeout(lockTimer);
  lockTimer = window.setTimeout(() => {
    lockedCells.value = new Set();
  }, 220);
}

function resetMotionState(): void {
  lockedCells.value = new Set();
  trailCells.value = new Set();
  dropShifts.value = null;
  dropStarting.value = false;
  spawning.value = false;
  flipSnapshot = null;
  if (lockTimer) window.clearTimeout(lockTimer);
  if (trailTimer) window.clearTimeout(trailTimer);
  if (spawnTimer) window.clearTimeout(spawnTimer);
  if (dropTimer) window.clearTimeout(dropTimer);
  if (dropShiftTimer) window.clearTimeout(dropShiftTimer);
  lockTimer = 0;
  trailTimer = 0;
  spawnTimer = 0;
  dropTimer = 0;
  dropShiftTimer = 0;
}

function showHardDropTrail(): void {
  if (reducedMotion()) return;
  const ghostY = fallingGhostY(state.value);
  const trail = new Set<string>();
  // 只留落点上方 3 格的短促拖影：整条下落路径点亮会拖出近一屏长尾巴。
  for (const cell of fallingCells(state.value.active)) {
    const finalY = ghostY + (cell.y - state.value.active.y);
    for (let y = Math.max(cell.y, finalY - 3); y < finalY; y += 1) trail.add(`${cell.x},${y}`);
  }
  trailCells.value = trail;
  // 拖影保留刚落下那块的颜色，不要在锁定时变成下一块的颜色。
  trailValue.value = fallingPieceValue(state.value.active.type);
  if (trailTimer) window.clearTimeout(trailTimer);
  trailTimer = window.setTimeout(() => {
    trailCells.value = new Set();
  }, 90);
}

function clearPressTimers(): void {
  while (dasTimers.length) {
    const timer = dasTimers.pop()!;
    window.clearTimeout(timer);
    window.clearInterval(timer);
  }
}

function clearDas(): void {
  if (dasTimer) window.clearTimeout(dasTimer);
  if (arrTimer) window.clearInterval(arrTimer);
  dasTimer = 0;
  arrTimer = 0;
  dasDir = '';
}

function startDas(dir: 'left' | 'right'): void {
  clearDas();
  dasDir = dir;
  applyAction(dir);
  dasTimer = window.setTimeout(() => {
    arrTimer = window.setInterval(() => applyAction(dir), 45);
  }, 150);
}

function stopDas(dir: 'left' | 'right'): void {
  const index = heldDirs.lastIndexOf(dir);
  if (index >= 0) heldDirs.splice(index, 1);
  if (dasDir !== dir) return;
  clearDas();
  const next = heldDirs[heldDirs.length - 1];
  if (next) startDas(next);
}

function emitStatus(): void {
  emit('status', {
    score: state.value.score,
    moves: state.value.moves,
    playing: started.value && !paused.value && !overlay.value && !state.value.over,
    difficulty: difficulty.value,
    label: started.value
      ? `${difficultyLabel.value} · ${state.value.level} 级 · 消 ${state.value.lines} 行`
      : '凑满一行消除得分',
  });
}

function progressSnapshot(): { data: FallingProgress; moves: number } | null {
  if (!started.value || state.value.over) return null;
  return {
    data: { state: state.value, resultEmitted: resultEmitted.value },
    moves: state.value.moves,
  };
}

function persistProgress(): void {
  const snapshot = progressSnapshot();
  if (snapshot) progress.save(snapshot.data, snapshot.moves);
  else progress.clear();
}

progress.bindSnapshot(progressSnapshot);

function addFloater(text: string): void {
  const id = ++floaterSeq;
  floaters.value = [...floaters.value.slice(-2), { id, text }];
  window.setTimeout(() => {
    floaters.value = floaters.value.filter((item) => item.id !== id);
  }, 1300);
}

function spawnParticles(count: number, durationMs = 520): void {
  if (reducedMotion() || !particleLayer.value) return;
  const layer = particleLayer.value;
  for (let i = 0; i < count; i += 1) {
    const star = document.createElement('span');
    star.className = 'falling-particle';
    star.textContent = '✦';
    star.style.left = `${8 + Math.random() * 84}%`;
    star.style.bottom = `${Math.random() * 12}%`;
    layer.appendChild(star);
    const dx = (Math.random() - 0.5) * 70;
    const dy = -(30 + Math.random() * 70);
    const anim = star.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.4)`, opacity: 0 },
      ],
      { duration: durationMs + Math.random() * (durationMs * 0.45), easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
    );
    anim.onfinish = () => star.remove();
  }
}

function guideSeen(): boolean {
  try {
    const raw = window.localStorage.getItem('starsprout.arcade.guideSeen.v1');
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) && parsed.includes('falling');
  } catch {
    return false;
  }
}

function startGame(nextDifficulty: FallingDifficulty, notify: boolean): void {
  if (clearTimer) window.clearTimeout(clearTimer);
  if (overlayTimer) window.clearTimeout(overlayTimer);
  resetMotionState();
  clearDas();
  heldDirs.length = 0;
  softHeld = false;
  clearPressTimers();
  pendingActions.length = 0;
  difficulty.value = nextDifficulty;
  state.value = createFallingGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  resultEmitted.value = false;
  overlay.value = false;
  clearing.value = null;
  gravityAcc = 0;
  lockElapsed = 0;
  lockResets = 0;
  started.value = true;
  // 首次引导未看过时先暂停等引导关掉再点开始，避免块在引导后面掉。
  paused.value = !guideSeen();
  pauseText.value = '准备好了吗？点任意处开始';
  if (notify) emit('new-game');
  emitStatus();
  persistProgress();
  spawnNewPiece();
}

function changeDifficulty(): void {
  progress.clear();
  started.value = false;
  overlay.value = false;
  paused.value = false;
  resultEmitted.value = false;
  resetMotionState();
  clearDas();
  heldDirs.length = 0;
  softHeld = false;
  clearPressTimers();
  pendingActions.length = 0;
  emitStatus();
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

function setPaused(value: boolean, text?: string): void {
  if (!started.value || state.value.over) return;
  if (value) {
    clearDas();
    heldDirs.length = 0;
    softHeld = false;
    clearPressTimers();
  }
  paused.value = value;
  if (text) pauseText.value = text;
  if (value) persistProgress();
  emitStatus();
}

function afterLock(): void {
  lockElapsed = 0;
  lockResets = 0;
  gravityAcc = 0;
  emitStatus();
  persistProgress();
  if (state.value.over) {
    if (!resultEmitted.value) {
      resultEmitted.value = true;
      emit('result', {
        won: false,
        score: state.value.score,
        moves: state.value.moves,
        difficulty: difficulty.value,
      });
    }
    overlayTimer = window.setTimeout(() => {
      overlay.value = true;
      emitStatus();
    }, 450);
    return;
  }
  // 消行动画期间缓冲的输入现在生效，不吞操作。
  const queued = pendingActions.splice(0);
  for (const action of queued) applyAction(action);
}

function doLock(result: FallingLockResult): void {
  if (result.clearedRows.length > 0) {
    soundEngine.playMerge('+');
    vibrate(14);
    if (result.fourLine) addFloater('星光四连！');
    else if (result.state.combo > 0) addFloater(`连击 ×${result.state.combo + 1}`);
    if (result.gained > 0) addFloater(`+${result.gained}`);
    if (result.leveledUp) addFloater(`升到 ${result.state.level} 级`);
    clearing.value = { rows: result.clearedRows, placedBoard: result.placedBoard };
    spawnParticles(14);
    clearTimer = window.setTimeout(
      () => {
        clearing.value = null;
        state.value = result.state;
        emitStatus();
        const dropMs = playRowDrop(result.clearedRows);
        spawnNewPiece();
        if (dropTimer) window.clearTimeout(dropTimer);
        dropTimer = window.setTimeout(afterLock, dropMs);
      },
      reducedMotion() ? 150 : 300,
    );
    return;
  }
  flashLocked(fallingCells(state.value.active).map((cell) => cell.y * FALLING_COLS + cell.x));
  state.value = result.state;
  spawnNewPiece();
  afterLock();
}

function applyAction(action: string): void {
  if (!started.value || overlay.value || state.value.over) return;
  if (clearing.value) {
    if (pendingActions.length < 6) pendingActions.push(action);
    return;
  }
  if (paused.value) return;
  const wasGrounded = isFallingGrounded(state.value);
  let next: FallingState | null = null;
  if (action === 'left') next = moveFalling(state.value, -1, 0);
  else if (action === 'right') next = moveFalling(state.value, 1, 0);
  else if (action === 'rotate') next = rotateFalling(state.value, 1);
  else if (action === 'rotate-ccw') next = rotateFalling(state.value, -1);
  else if (action === 'down') {
    next = moveFalling(state.value, 0, 1);
    if (next) next = { ...next, score: next.score + 1 };
  } else if (action === 'hold') {
    next = holdFalling(state.value);
    if (next) {
      soundEngine.playSelect();
      lockElapsed = 0;
      lockResets = 0;
      gravityAcc = 0;
    }
  } else if (action === 'hard') {
    showHardDropTrail();
    const { result } = hardDropFalling(state.value);
    soundEngine.playMerge();
    vibrate(10);
    if (!reducedMotion()) {
      shaking.value = true;
      window.setTimeout(() => {
        shaking.value = false;
      }, 160);
      spawnParticles(5, 220);
    }
    doLock(result);
    return;
  }
  if (!next) return;
  captureFlip();
  state.value = next;
  void nextTick(playFlip);
  if (action === 'hold') {
    spawnNewPiece();
    emitStatus();
    persistProgress();
    if (state.value.over) afterLock();
    return;
  }
  // 落地宽限内挪动/旋转重置计时（有上限，防无限拖延）。
  if (wasGrounded && action !== 'down' && lockResets < FALLING_LOCK_RESET_LIMIT) {
    lockElapsed = 0;
    lockResets += 1;
  }
  if (action === 'down') gravityAcc = 0;
  emitStatus();
}

function tick(ts: number): void {
  rafId = window.requestAnimationFrame(tick);
  const dt = lastTs ? Math.min(ts - lastTs, 100) : 0;
  lastTs = ts;
  if (!canPlay.value || dt === 0) return;
  if (isFallingGrounded(state.value)) {
    lockElapsed += dt;
    if (lockElapsed >= FALLING_LOCK_DELAY_MS) {
      doLock(lockFalling(state.value));
    }
    return;
  }
  lockElapsed = 0;
  const interval = softHeld
    ? Math.min(45, fallingIntervalMs(difficulty.value, state.value.level) / 16)
    : fallingIntervalMs(difficulty.value, state.value.level);
  gravityAcc += dt;
  let moved = false;
  if (gravityAcc >= interval) {
    captureFlip();
    while (gravityAcc >= interval && canPlay.value && !isFallingGrounded(state.value)) {
      gravityAcc -= interval;
      const next = moveFalling(state.value, 0, 1);
      if (!next) break;
      state.value = softHeld ? { ...next, score: next.score + 1 } : next;
      moved = true;
    }
    if (moved) void nextTick(playFlip);
  }
  if (softHeld) emitStatus();
}

// 棋盘渲染：已落定 + 影子 + 活动块（消行期间展示消行前棋盘闪光）。
const displayCells = computed(() => {
  const board = clearing.value ? clearing.value.placedBoard : state.value.board;
  const cells: {
    value: number;
    row: number;
    kind: 'settled' | 'ghost' | 'active' | 'clearing' | 'trail' | 'empty';
  }[] = [];
  const ghostSet = new Set<string>();
  const activeSet = new Set<string>();
  if (!clearing.value && started.value && !state.value.over) {
    if (math24.settings.fallingGhostEnabled === true) {
      const ghostY = fallingGhostY(state.value);
      for (const cell of fallingCells({ ...state.value.active, y: ghostY })) {
        ghostSet.add(`${cell.x},${cell.y}`);
      }
    }
    for (const cell of fallingCells(state.value.active)) {
      activeSet.add(`${cell.x},${cell.y}`);
    }
  }
  const activeValue = fallingPieceValue(state.value.active.type);
  for (let row = FALLING_HIDDEN_ROWS; row < FALLING_HIDDEN_ROWS + FALLING_VISIBLE_ROWS; row += 1) {
    for (let col = 0; col < FALLING_COLS; col += 1) {
      const key = `${col},${row}`;
      const settled = board[row * FALLING_COLS + col] ?? 0;
      if (clearing.value && clearing.value.rows.includes(row) && settled !== 0) {
        cells.push({ value: settled, row, kind: 'clearing' });
      } else if (activeSet.has(key)) {
        cells.push({ value: activeValue, row, kind: 'active' });
      } else if (settled !== 0) {
        cells.push({ value: settled, row, kind: 'settled' });
      } else if (ghostSet.has(key)) {
        cells.push({ value: activeValue, row, kind: 'ghost' });
      } else if (trailCells.value.has(key)) {
        cells.push({ value: trailValue.value || activeValue, row, kind: 'trail' });
      } else {
        cells.push({ value: 0, row, kind: 'empty' });
      }
    }
  }
  return cells;
});

// 消行后让上方格子从旧位置滑到新位置，而不是瞬移。
function cellStyle(cell: { row: number; kind: string }): Record<string, string> {
  const shift = dropShifts.value?.[cell.row];
  if (cell.kind !== 'settled' || !shift) return {};
  return { transform: `translateY(calc(-${shift} * (100% + 1px)))` };
}

function previewStyle(type: FallingPieceType): Record<string, string> {
  const cells = fallingPreviewCells(type);
  return {
    gridTemplateColumns: `repeat(${cells[0]!.cols}, var(--falling-preview-cell))`,
    gridTemplateRows: `repeat(${cells[0]!.rows}, var(--falling-preview-cell))`,
  };
}

function previewCellOn(type: FallingPieceType, index: number): boolean {
  const cells = fallingPreviewCells(type);
  const cols = cells[0]!.cols;
  const x = index % cols;
  const y = Math.floor(index / cols);
  return cells.some((cell) => cell.x === x && cell.y === y);
}

function previewCellCount(type: FallingPieceType): number {
  const cells = fallingPreviewCells(type);
  return cells[0]!.cols * cells[0]!.rows;
}

// 按钮长按连移（DAS 150ms 后每 60ms 一格）。
function pressStart(action: string): void {
  if (action === 'down') {
    softHeld = true;
    vibrate(4);
    return;
  }
  applyAction(action);
  if (action !== 'hard') vibrate(6);
  if (action === 'left' || action === 'right') {
    const delay = window.setTimeout(() => {
      const repeat = window.setInterval(() => applyAction(action), 60);
      dasTimers.push(repeat);
    }, 150);
    dasTimers.push(delay);
  }
}

function pressEnd(action: string): void {
  if (action === 'down') softHeld = false;
  clearPressTimers();
}

// 棋盘手势：锁定主轴，左右滑移动、下滑软降、滑够两格或快速下甩即落底、点按旋转。
let gesture: {
  x: number;
  y: number;
  lastX: number;
  lastY: number;
  start: number;
  moved: boolean;
  axis: '' | 'x' | 'y';
  step: number;
  cell: number;
} | null = null;

function gestureCell(): number {
  const width = boardEl.value?.clientWidth ?? 240;
  return Math.max(16, width / FALLING_COLS);
}

// 双击放大屏蔽（iOS Safari 忽略 user-scalable=no，点按旋转连点易触发双击缩放）：
// 棋盘/按钮坞 touch-action:none 之外再叠三层——触摸 pointerdown preventDefault
// 抑制兼容鼠标事件与 dblclick 合成；350ms 内第二次 touchend preventDefault
// 挡双击缩放（旋转已在 pointerup 完成，不吞操作）；dblclick 在模板层 prevent。
// gesturestart 在挂载期拦截捏合缩放手势，卸载移除，不影响其他页面。
let lastTouchEndAt = 0;
function onRapidTouchEnd(event: TouchEvent): void {
  const now = performance.now();
  if (now - lastTouchEndAt < 350) event.preventDefault();
  lastTouchEndAt = now;
}
function onGestureStart(event: Event): void {
  event.preventDefault();
}
function onPointerDown(event: PointerEvent): void {
  if (event.pointerType === 'touch') event.preventDefault();
  if (paused.value) {
    setPaused(false);
    return;
  }
  gesture = {
    x: event.clientX,
    y: event.clientY,
    lastX: event.clientX,
    lastY: event.clientY,
    start: performance.now(),
    moved: false,
    axis: '',
    step: gestureCell() * 0.7,
    cell: gestureCell(),
  };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function onPointerMove(event: PointerEvent): void {
  if (!gesture || !canPlay.value) return;
  if (!gesture.axis) {
    const ax = Math.abs(event.clientX - gesture.x);
    const ay = Math.abs(event.clientY - gesture.y);
    if (Math.max(ax, ay) < 8) return;
    gesture.axis = ax > ay ? 'x' : 'y';
  }
  if (gesture.axis === 'x') {
    const dx = event.clientX - gesture.lastX;
    if (Math.abs(dx) < gesture.step) return;
    const steps = Math.trunc(dx / gesture.step);
    for (let i = 0; i < Math.abs(steps); i += 1) applyAction(steps > 0 ? 'right' : 'left');
    gesture.lastX += steps * gesture.step;
    gesture.moved = true;
    return;
  }
  const dy = event.clientY - gesture.lastY;
  const dropStep = gesture.cell * 1.2;
  if (dy < dropStep) return;
  const steps = Math.trunc(dy / dropStep);
  for (let i = 0; i < steps; i += 1) applyAction('down');
  gesture.lastY += steps * dropStep;
  gesture.moved = true;
}
function onPointerUp(event: PointerEvent): void {
  if (!gesture) return;
  // 快速一甩时浏览器可能只派发少数 move 事件，松手时把剩余位移补算进去。
  if (gesture.axis === 'x') {
    const restX = event.clientX - gesture.lastX;
    const steps = Math.trunc(restX / gesture.step);
    for (let i = 0; i < Math.abs(steps); i += 1) applyAction(steps > 0 ? 'right' : 'left');
    if (steps !== 0) gesture.moved = true;
  }
  const totalDy = event.clientY - gesture.y;
  const totalDx = event.clientX - gesture.x;
  const dt = performance.now() - gesture.start;
  const quickDown = gesture.axis === 'y' && (totalDy >= gesture.cell * 2 || (totalDy > 40 && dt < 250));
  const tapped = !gesture.moved && Math.abs(totalDx) < 12 && Math.abs(totalDy) < 12 && dt < 400;
  gesture = null;
  if (quickDown) applyAction('hard');
  else if (tapped) {
    applyAction('rotate');
  }
}

const KEY_ACTIONS: Record<string, string> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowDown: 'down',
  ArrowUp: 'rotate',
  x: 'rotate',
  X: 'rotate',
  z: 'rotate-ccw',
  Z: 'rotate-ccw',
  ' ': 'hard',
  c: 'hold',
  C: 'hold',
};

function onKeydown(event: KeyboardEvent): void {
  if (!started.value || overlay.value) return;
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
  const key = event.key;
  if (key === 'p' || key === 'P' || key === 'Escape') {
    setPaused(!paused.value);
    return;
  }
  if (paused.value) return;
  const action = KEY_ACTIONS[key];
  if (!action) return;
  event.preventDefault();
  if (event.repeat) return;
  if (action === 'left' || action === 'right') {
    if (!heldDirs.includes(action)) heldDirs.push(action);
    startDas(action);
    return;
  }
  if (action === 'down') {
    softHeld = true;
  }
  applyAction(action);
}

function onKeyup(event: KeyboardEvent): void {
  const action = KEY_ACTIONS[event.key];
  if (!action) return;
  if (action === 'left' || action === 'right') stopDas(action);
  else if (action === 'down') softHeld = false;
}

function releaseInputs(): void {
  clearDas();
  heldDirs.length = 0;
  softHeld = false;
  clearPressTimers();
}

function askRestart(): void {
  confirm.ask(
    { title: '重新开始这一局？', text: '现在的进度会清掉，从头开始这一局。', confirmLabel: '重新开始' },
    state.value.moves > 0,
    () => restart(),
  );
}

function askChangeDifficulty(): void {
  confirm.ask(
    { title: '换个难度？', text: '现在的进度会清掉，回到难度选择。', confirmLabel: '换难度' },
    state.value.moves > 0,
    () => changeDifficulty(),
  );
}

watch(
  () => math24.modal,
  (modal) => {
    if (modal !== 'none' && canPlay.value) setPaused(true, '暂停中，点任意处继续');
  },
);

function onVisibility(): void {
  if (document.visibilityState === 'hidden' && canPlay.value) {
    setPaused(true, '暂停中，点任意处继续');
  }
}

defineExpose({ restart });

onMounted(() => {
  rafId = window.requestAnimationFrame(tick);
  window.addEventListener('keydown', onKeydown);
  document.addEventListener('gesturestart', onGestureStart, { passive: false });
  window.addEventListener('keyup', onKeyup);
  window.addEventListener('blur', releaseInputs);
  document.addEventListener('visibilitychange', onVisibility);
  if (restoredProgress) {
    emit('status', {
      score: state.value.score,
      moves: state.value.moves,
      playing: false,
      label: `${difficultyLabel.value} · ${state.value.level} 级 · 消 ${state.value.lines} 行`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
  }
});

onBeforeUnmount(() => {
  window.cancelAnimationFrame(rafId);
  window.removeEventListener('keydown', onKeydown);
  document.removeEventListener('gesturestart', onGestureStart);
  window.removeEventListener('keyup', onKeyup);
  window.removeEventListener('blur', releaseInputs);
  document.removeEventListener('visibilitychange', onVisibility);
  if (clearTimer) window.clearTimeout(clearTimer);
  if (overlayTimer) window.clearTimeout(overlayTimer);
  releaseInputs();
  resetMotionState();
});
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card falling-card" :class="{ 'is-setup': !started }" @dblclick.prevent>
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>星块下落</h2>
            <p>方块从天上掉下来，挪一挪、转一转，凑满一行就消失。</p>
          </div>
        </div>
        <div class="sudoku-difficulty-grid" role="group" aria-label="选择难度">
          <button
            v-for="option in DIFFICULTY_OPTIONS"
            :key="option.id"
            class="sudoku-difficulty-card"
            :class="`difficulty-${option.id}`"
            @click="startGame(option.id, true)"
          >
            <span class="sudoku-difficulty-icon" aria-hidden="true">
              <ControlIconSvg :name="option.icon" :size="18" />
            </span>
            <span class="sudoku-difficulty-body">
              <strong>{{ option.label }}</strong>
              <em>{{ option.hint }}</em>
            </span>
            <span class="sudoku-difficulty-clues">
              <b>{{ option.sizeLabel }}</b>
              <i>速度</i>
            </span>
            <ControlIconSvg class="sudoku-difficulty-arrow" name="chevron-right" :size="16" />
          </button>
        </div>
      </div>

      <template v-else>
        <div class="game-board-head">
          <div class="falling-head-title">
            <h2>星块下落</h2>
            <p>{{ difficultyLabel }} · {{ state.level }} 级</p>
          </div>
          <div class="falling-bar">
            <button
              class="falling-bar-box falling-hold-btn"
              :class="{ 'is-used': state.holdUsed }"
              aria-label="暂存当前方块"
              @click="applyAction('hold')"
            >
              <span class="falling-bar-label">暂存</span>
              <span v-if="state.hold" class="falling-bar-preview" :style="previewStyle(state.hold)">
                <i
                  v-for="index in previewCellCount(state.hold)"
                  :key="index"
                  :class="
                    previewCellOn(state.hold, index - 1) ? `falling-color-${fallingPieceValue(state.hold)} is-on` : ''
                  "
                ></i>
              </span>
              <span v-else class="falling-bar-empty">空</span>
            </button>
            <div v-for="(piece, index) in nextPieces" :key="index" class="falling-bar-box">
              <span class="falling-bar-label">{{ index === 0 ? '下一个' : '再下一个' }}</span>
              <span class="falling-bar-preview" :style="previewStyle(piece)">
                <i
                  v-for="cellIndex in previewCellCount(piece)"
                  :key="cellIndex"
                  :class="previewCellOn(piece, cellIndex - 1) ? `falling-color-${fallingPieceValue(piece)} is-on` : ''"
                ></i>
              </span>
            </div>
          </div>
          <div class="sudoku-head-chips falling-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="star" :size="12" />
              {{ state.score }} 分
            </span>
            <span class="game-best-chip">
              <ControlIconSvg name="target" :size="12" />
              消 {{ state.lines }} 行
            </span>
            <button
              class="falling-pause-btn"
              :aria-label="paused ? '继续' : '暂停'"
              :title="paused ? '继续' : '暂停'"
              @click="paused ? setPaused(false) : setPaused(true, '暂停中，点任意处继续')"
            >
              <ControlIconSvg :name="paused ? 'play' : 'pause'" :size="16" />
            </button>
          </div>
        </div>

        <div class="falling-layout">
          <div class="falling-side">
            <button
              class="falling-side-box falling-hold-btn"
              :class="{ 'is-used': state.holdUsed }"
              aria-label="暂存当前方块"
              @click="applyAction('hold')"
            >
              <span class="falling-side-label">暂存</span>
              <span v-if="state.hold" class="falling-preview" :style="previewStyle(state.hold)">
                <i
                  v-for="index in previewCellCount(state.hold)"
                  :key="index"
                  :class="
                    previewCellOn(state.hold, index - 1) ? `falling-color-${fallingPieceValue(state.hold)} is-on` : ''
                  "
                ></i>
              </span>
              <span v-else class="falling-side-empty">空</span>
            </button>
            <div class="falling-side-box">
              <span class="falling-side-label">等级</span>
              <strong class="falling-side-num">{{ state.level }}</strong>
              <span class="falling-side-label">消行</span>
              <strong class="falling-side-num">{{ state.lines }}</strong>
            </div>
          </div>

          <div
            ref="boardEl"
            class="falling-board"
            :class="{ 'is-shaking': shaking, 'is-stack-high': stackHigh, 'is-grounded': grounded }"
            role="group"
            aria-label="星块下落棋盘，左右滑移动，点按旋转，下滑落到底"
            data-falling-board
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="gesture = null"
            @touchend="onRapidTouchEnd"
          >
            <span
              v-for="(cell, index) in displayCells"
              :key="index"
              class="falling-cell"
              :class="[
                cell.value ? `falling-color-${cell.value}` : '',
                `is-${cell.kind}`,
                {
                  'is-locked': lockedCells.has(index + FALLING_HIDDEN_ROWS * FALLING_COLS),
                  'is-spawning': spawning && cell.kind === 'active',
                  'is-drop-start': dropStarting && cell.kind === 'settled',
                },
              ]"
              :style="cellStyle(cell)"
            ></span>
            <div ref="particleLayer" class="falling-particles" aria-hidden="true"></div>
            <div class="falling-floaters" aria-hidden="true">
              <span v-for="floater in floaters" :key="floater.id" class="falling-floater">{{ floater.text }}</span>
            </div>
            <div v-if="paused && !overlay" class="falling-pause-overlay" @click="setPaused(false)">
              <button class="falling-pause-resume" @click.stop="setPaused(false)">
                <ControlIconSvg name="play" :size="28" />
                <span>{{ pauseText }}</span>
              </button>
              <!-- 菜单不冒泡：棋盘的「点任意处继续」在 pointerdown 就会恢复游戏 -->
              <div class="falling-pause-menu" @pointerdown.stop @click.stop @keydown.enter.stop>
                <button class="falling-pause-menu-btn" @click="askRestart">
                  <ControlIconSvg name="refresh" :size="16" />
                  <span>重新开始</span>
                </button>
                <button class="falling-pause-menu-btn" @click="askChangeDifficulty">
                  <ControlIconSvg name="target" :size="16" />
                  <span>换难度</span>
                </button>
              </div>
            </div>
          </div>

          <div class="falling-side">
            <div v-for="(piece, index) in nextPieces" :key="index" class="falling-side-box">
              <span class="falling-side-label">{{ index === 0 ? '下一个' : '再下一个' }}</span>
              <span class="falling-preview" :style="previewStyle(piece)">
                <i
                  v-for="cellIndex in previewCellCount(piece)"
                  :key="cellIndex"
                  :class="previewCellOn(piece, cellIndex - 1) ? `falling-color-${fallingPieceValue(piece)} is-on` : ''"
                ></i>
              </span>
            </div>
            <button class="falling-side-box falling-hold-btn" aria-label="重新开始" @click="askRestart">
              <span class="falling-side-label">重开</span>
              <ControlIconSvg name="refresh" :size="18" />
            </button>
            <button class="falling-side-box falling-hold-btn" aria-label="换难度" @click="askChangeDifficulty">
              <span class="falling-side-label">难度</span>
              <ControlIconSvg name="target" :size="18" />
            </button>
          </div>
        </div>
        <p class="game-hint-line falling-hint-touch">{{ math24.settings.fallingGhostEnabled !== true ? '影子已关 · 棋盘上横滑可挪位、下滑可落底' : '影子是落点 · 棋盘上横滑可挪位、下滑可落底' }}</p>
        <p class="game-hint-line falling-hint-keys">
          ← → 移动 · ↑ / X 旋转 · Z 反转 · ↓ 加速 · 空格落底 · C 暂存 · P 暂停
        </p>
      </template>

      <GameCompletionOverlay v-if="overlay">
        <span class="game-overlay-icon">
          <ControlIconSvg name="trophy" :size="26" />
        </span>
        <h3 class="game-overlay-title">堆得好高啦！</h3>
        <p class="game-overlay-score">
          <span class="game-overlay-score-label">得分</span>{{ state.score }}
        </p>
        <p class="game-overlay-text">
          {{ difficultyLabel }} · 消了 {{ state.lines }} 行，升到 {{ state.level }} 级，成绩已记入游戏馆。
        </p>
        <div class="game-overlay-actions">
          <button class="btn-cosmic btn-gold" @click="startGame(difficulty, true)">再来一局</button>
          <button class="btn-soft" @click="changeDifficulty">换难度</button>
          <button class="btn-soft" @click="emit('leave')">返回大厅</button>
        </div>
      </GameCompletionOverlay>
    </div>
  </div>

  <footer
    v-if="started && !overlay"
    class="focus-bottom-dock game-dock falling-dock"
    @dblclick.prevent
    @touchend="onRapidTouchEnd"
  >
    <div class="falling-dock-grid" role="group" aria-label="星块下落操作按钮">
      <button class="falling-dock-btn" aria-label="暂存" @pointerdown.prevent="pressStart('hold')">
        <ControlIconSvg name="save" :size="18" /><span>暂存</span>
      </button>
      <button
        class="falling-dock-btn"
        aria-label="左移"
        @pointerdown.prevent="pressStart('left')"
        @pointerup="pressEnd('left')"
        @pointerleave="pressEnd('left')"
        @pointercancel="pressEnd('left')"
      >
        <ControlIconSvg name="arrow-left" :size="18" /><span>左移</span>
      </button>
      <button
        class="falling-dock-btn"
        aria-label="右移"
        @pointerdown.prevent="pressStart('right')"
        @pointerup="pressEnd('right')"
        @pointerleave="pressEnd('right')"
        @pointercancel="pressEnd('right')"
      >
        <ControlIconSvg name="arrow-right" :size="18" /><span>右移</span>
      </button>
      <button class="falling-dock-btn" aria-label="旋转" @pointerdown.prevent="pressStart('rotate')">
        <ControlIconSvg name="refresh" :size="18" /><span>旋转</span>
      </button>
      <button
        class="falling-dock-btn"
        aria-label="加速下落"
        @pointerdown.prevent="pressStart('down')"
        @pointerup="pressEnd('down')"
        @pointerleave="pressEnd('down')"
        @pointercancel="pressEnd('down')"
      >
        <ControlIconSvg name="chevron-down" :size="18" /><span>加速</span>
      </button>
      <button class="falling-dock-btn is-hard" aria-label="落到底" @pointerdown.prevent="pressStart('hard')">
        <ControlIconSvg name="bolt" :size="18" /><span>落底</span>
      </button>
    </div>
    <!-- 手机端：左手方向组（移动/软降）、右手动作组（旋转/落底），重开与难度在暂停菜单 -->
    <div class="falling-pad" role="group" aria-label="星块下落操作按键">
      <div class="falling-pad-move">
        <button
          class="falling-dock-btn falling-key"
          aria-label="左移"
          @pointerdown.prevent="pressStart('left')"
          @pointerup="pressEnd('left')"
          @pointerleave="pressEnd('left')"
          @pointercancel="pressEnd('left')"
        >
          <ControlIconSvg name="arrow-left" :size="22" /><span>左移</span>
        </button>
        <button
          class="falling-dock-btn falling-key"
          aria-label="加速下落"
          @pointerdown.prevent="pressStart('down')"
          @pointerup="pressEnd('down')"
          @pointerleave="pressEnd('down')"
          @pointercancel="pressEnd('down')"
        >
          <ControlIconSvg name="chevron-down" :size="22" /><span>加速</span>
        </button>
        <button
          class="falling-dock-btn falling-key"
          aria-label="右移"
          @pointerdown.prevent="pressStart('right')"
          @pointerup="pressEnd('right')"
          @pointerleave="pressEnd('right')"
          @pointercancel="pressEnd('right')"
        >
          <ControlIconSvg name="arrow-right" :size="22" /><span>右移</span>
        </button>
      </div>
      <div class="falling-pad-action">
        <button
          class="falling-dock-btn falling-key is-round is-rotate"
          aria-label="旋转"
          @pointerdown.prevent="pressStart('rotate')"
        >
          <ControlIconSvg name="refresh" :size="26" /><span>旋转</span>
        </button>
        <button
          class="falling-dock-btn falling-key is-round is-hard"
          aria-label="落到底"
          @pointerdown.prevent="pressStart('hard')"
        >
          <ControlIconSvg name="bolt" :size="20" /><span>落底</span>
        </button>
      </div>
    </div>
  </footer>
  <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />
</template>

<style scoped>
/* 双击放大屏蔽：卡片/按钮坞 manipulation（禁双击缩放、保留纵向滚动），
   棋盘与坞按钮 none 更强；连点不选字、不弹长按菜单。 */
.falling-card {
  touch-action: manipulation;
  -webkit-touch-callout: none;
}
.falling-layout,
.falling-dock {
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.falling-dock {
  touch-action: manipulation;
}
.falling-hold-btn,
.falling-pause-btn,
.falling-pause-overlay {
  touch-action: manipulation;
}
.falling-layout {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  gap: var(--ss-space-2);
}
.falling-side {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
  width: 56px;
  flex: none;
}
.falling-hint-keys {
  display: none;
}
.falling-side-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--ss-space-1);
  min-height: 64px;
  padding: var(--ss-space-2) var(--ss-space-hairline);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-md);
  background: var(--surface-sunken);
  color: var(--text-primary);
}
.falling-hold-btn {
  cursor: pointer;
  font: inherit;
}
.falling-hold-btn.is-used {
  opacity: 0.45;
}
.falling-side-label {
  color: var(--text-muted);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-bold);
  white-space: nowrap;
}
.falling-side-num {
  font-size: var(--ss-font-size-xl);
  line-height: var(--ss-leading-tight);
}
.falling-side-empty {
  color: var(--text-muted);
  font-size: var(--ss-font-size-sm);
  padding: var(--ss-space-3) 0;
}
.falling-preview {
  display: grid;
  --falling-preview-cell: 11px;
  gap: var(--ss-space-hairline);
}
.falling-preview i {
  width: var(--falling-preview-cell);
  height: var(--falling-preview-cell);
  border-radius: calc(var(--ss-radius-sm) / 2);
}
.falling-preview i.is-on {
  background-image: linear-gradient(
    180deg,
    color-mix(in srgb, var(--text-on-brand) 30%, transparent) 0%,
    color-mix(in srgb, var(--text-on-brand) 10%, transparent) 38%,
    transparent 55%
  );
  box-shadow:
    inset 0 0 0 1px var(--border-soft),
    inset 0 -2px 0 color-mix(in srgb, var(--text-primary) 18%, transparent);
}
.falling-bar {
  display: none;
}
.falling-bar-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-hairline);
  flex: none;
  width: 56px;
  height: 64px;
  --falling-preview-cell: 11px;
  padding: var(--ss-space-1);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-md);
  background: var(--surface-sunken);
  color: var(--text-primary);
}
.falling-bar-label {
  color: var(--text-muted);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-bold);
  line-height: var(--ss-leading-tight);
  white-space: nowrap;
}
.falling-bar-preview {
  display: grid;
  gap: var(--ss-space-hairline);
}
.falling-bar-preview i {
  width: var(--falling-preview-cell);
  height: var(--falling-preview-cell);
  border-radius: calc(var(--ss-radius-sm) / 2);
}
.falling-bar-preview i.is-on {
  background-image: linear-gradient(
    180deg,
    color-mix(in srgb, var(--text-on-brand) 30%, transparent) 0%,
    color-mix(in srgb, var(--text-on-brand) 10%, transparent) 38%,
    transparent 55%
  );
  box-shadow:
    inset 0 0 0 1px var(--border-soft),
    inset 0 -2px 0 color-mix(in srgb, var(--text-primary) 18%, transparent);
}
.falling-bar-empty {
  display: grid;
  place-items: center;
  width: calc(var(--falling-preview-cell) * 2 + 1px);
  height: calc(var(--falling-preview-cell) * 2 + 1px);
  border: 1px dashed var(--border-strong);
  border-radius: calc(var(--ss-radius-sm) / 2);
  color: var(--text-muted);
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-none);
}
.falling-board {
  position: relative;
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  grid-template-rows: repeat(20, 1fr);
  gap: var(--ss-space-hairline);
  flex: none;
  /* 移动端：侧栏收窄后棋盘吃满剩余宽，同时受视口高约束保证一屏 */
  width: min(240px, calc(100vw - 168px), calc((100dvh - 264px) / 2));
  aspect-ratio: 1 / 2;
  padding: var(--ss-space-1);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-md);
  background: var(--surface-sunken-strong);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  overflow: hidden;
}
.falling-board.is-stack-high {
  border-top-color: var(--accent-gold);
  box-shadow: inset 0 10px 18px -12px var(--accent-gold);
}
.falling-board.is-shaking {
  animation: fallingShake 160ms var(--ss-easing-standard);
}
.falling-board.is-grounded {
  animation: fallingGroundPulse 600ms var(--ss-easing-standard) infinite;
}
@keyframes fallingGroundPulse {
  0%,
  100% {
    box-shadow: none;
  }
  50% {
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent-gold) 55%, transparent);
  }
}
@keyframes fallingShake {
  0% {
    transform: translateY(0);
  }
  40% {
    transform: translateY(2px);
  }
  100% {
    transform: translateY(0);
  }
}
.falling-cell {
  border-radius: var(--ss-radius-sm);
  background: var(--surface-option);
  transition:
    background-color 220ms var(--ss-easing-standard),
    box-shadow 220ms var(--ss-easing-standard),
    transform 220ms var(--ss-easing-out),
    opacity 60ms linear;
}
.falling-cell.is-active,
.falling-cell.is-settled {
  background-image: linear-gradient(
    180deg,
    color-mix(in srgb, var(--text-on-brand) 30%, transparent) 0%,
    color-mix(in srgb, var(--text-on-brand) 10%, transparent) 38%,
    transparent 55%
  );
  box-shadow:
    inset 0 0 0 1px var(--border-soft),
    inset 0 -3px 0 color-mix(in srgb, var(--text-primary) 18%, transparent);
}
.falling-cell.is-active {
  filter: brightness(1.12);
  z-index: 1;
}
.falling-cell.is-spawning {
  animation: fallingSpawn 180ms var(--ss-easing-out);
}
@keyframes fallingSpawn {
  0% {
    opacity: 0;
    transform: scale(0.6);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}
.falling-cell.is-locked {
  animation: fallingLockPulse 220ms var(--ss-easing-out);
}
@keyframes fallingLockPulse {
  0% {
    transform: scale(0.86);
    filter: brightness(1.5);
  }
  100% {
    transform: scale(1);
    filter: brightness(1);
  }
}
.falling-cell.is-drop-start {
  transition: none;
}
.falling-cell.is-ghost {
  opacity: 0.28;
  box-shadow: inset 0 0 0 2px var(--border-strong);
}
.falling-cell.is-trail {
  opacity: 0.18;
  /* 不继承棋盘格 220ms 背景过渡，否则拖影移除后还会残留渐隐。 */
  transition: none;
  animation: fallingTrail 90ms var(--ss-easing-out) forwards;
}
@keyframes fallingTrail {
  0% {
    opacity: 0.32;
  }
  100% {
    opacity: 0;
  }
}
.falling-cell.is-clearing {
  animation: fallingClearFlash 300ms var(--ss-easing-out) forwards;
}
@keyframes fallingClearFlash {
  0% {
    filter: brightness(1);
    opacity: 1;
  }
  30% {
    filter: brightness(2.2);
    opacity: 1;
  }
  100% {
    filter: brightness(1.6);
    opacity: 0;
    transform: scale(0.6);
  }
}
.falling-color-1 {
  background: var(--accent-cyan);
}
.falling-color-2 {
  background: var(--accent-gold);
}
.falling-color-3 {
  background: var(--accent-purple);
}
.falling-color-4 {
  background: var(--accent-emerald);
}
.falling-color-5 {
  background: var(--accent-pink);
}
.falling-color-6 {
  background: var(--accent-orange);
}
.falling-color-7 {
  background: color-mix(in srgb, var(--accent-cyan) 55%, var(--accent-purple));
}
.falling-particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
/* 粒子是 createElement 动态节点，没有 scoped 属性，必须 :deep 才能命中定位 */
.falling-particles :deep(.falling-particle) {
  position: absolute;
  color: var(--accent-gold);
  font-size: var(--ss-font-size-sm);
  pointer-events: none;
}
.falling-floaters {
  position: absolute;
  top: 18%;
  right: var(--ss-space-2);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--ss-space-1);
  pointer-events: none;
}
.falling-floater {
  color: var(--accent-gold);
  font-size: var(--ss-font-size-lg);
  font-weight: var(--ss-weight-extrabold);
  text-shadow: 0 1px 6px var(--surface-backdrop);
  animation: fallingFloater 1.3s var(--ss-easing-out) forwards;
}
@keyframes fallingFloater {
  0% {
    opacity: 0;
    transform: translateY(8px);
  }
  18% {
    opacity: 1;
    transform: translateY(0);
  }
  75% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(-14px);
  }
}
.falling-pause-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-3);
  background: color-mix(in srgb, var(--surface-backdrop) 72%, transparent);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
  z-index: 3;
}
.falling-pause-resume {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--ss-space-3);
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-4);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.falling-pause-menu {
  position: absolute;
  bottom: var(--ss-space-4);
  display: flex;
  gap: var(--ss-space-2);
  cursor: default;
}
.falling-pause-menu-btn {
  display: flex;
  align-items: center;
  gap: var(--ss-space-1);
  min-height: 44px;
  padding: 0 var(--ss-space-3);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-card);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
.falling-pause-menu-btn:active {
  background: var(--surface-selected);
}
.falling-pause-btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-hover);
  color: var(--text-primary);
  cursor: pointer;
}
.falling-dock-grid {
  display: grid;
  /* 宽度按使用频率分级：左右移动最常用给最宽，加速相对收窄（同排等高不变） */
  grid-template-columns: 0.9fr 1.55fr 1.55fr 1.1fr 1fr 1.1fr;
  gap: var(--ss-space-2);
  width: min(100%, 560px);
  margin: 0 auto;
}
.falling-dock-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-hairline);
  min-width: 44px;
  height: 64px;
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-md);
  background: var(--surface-hover);
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
}
.falling-dock-btn:active {
  transform: scale(0.96);
  background: var(--surface-selected);
}
.falling-dock-btn.is-hard {
  border-color: color-mix(in srgb, var(--accent-gold) 60%, transparent);
  color: var(--accent-gold);
}
.falling-pad {
  display: none;
}
/* 平板：棋盘与侧栏随空间放大，不再是移动窄列 */
@media (min-width: 641px) {
  .falling-card {
    max-width: 600px;
  }
  .falling-side {
    width: 88px;
  }
  .falling-side-box {
    min-height: 80px;
  }
  .falling-preview {
    --falling-preview-cell: 13px;
  }
  .falling-board {
    width: min(300px, 42vw, calc((100dvh - 264px) / 2));
  }
  .falling-dock-grid {
    width: min(100%, 600px);
  }
}

/* 桌面：棋盘按视口高放大、侧栏舒展；精细指针设备以键盘为主，
   按钮坞隐藏腾出高度（鼠标仍可拖/点棋盘，侧栏暂存/重开/难度保留） */
@media (min-width: 900px) {
  .falling-card {
    max-width: 640px;
  }
  .falling-side {
    width: 112px;
  }
  .falling-side-box {
    min-height: 92px;
  }
  .falling-preview {
    --falling-preview-cell: 15px;
  }
  .falling-board {
    width: min(296px, calc((100dvh - 264px) / 2));
  }
}
@media (min-width: 900px) and (hover: hover) and (pointer: fine) {
  .falling-dock {
    display: none;
  }
  .falling-hint-touch {
    display: none;
  }
  .falling-hint-keys {
    display: block;
  }
  .falling-board {
    /* 无按钮坞后多出约 80px 高，棋盘继续放大且整页一屏 */
    width: min(300px, calc((100dvh - 218px) / 2));
  }
}
/* 手机：侧栏收进顶部状态条，棋盘吃满剩余高度。
   2026-12-16 真机反馈棋盘太窄：列数保持标准 10 列×20 行不变，
   把顶栏/状态条/卡片边距的纵向空间让给棋盘，显示尺寸撑宽。 */
@media (max-width: 640px) {
  /* 顶栏三行（按钮/标题/chips）压成一行：标题与 chips 并排，
     隐藏最佳徽标与目标文案（卡内状态条已有等级/消行），按钮 44px 不变。 */
  :global(.game-play-shell:has(.falling-card) .game-play-topbar) {
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas: 'left center right';
    padding: var(--ss-space-2) var(--ss-space-3);
    gap: var(--ss-space-2);
  }
  :global(.game-play-shell:has(.falling-card) .game-stat-row) {
    grid-area: center;
    justify-content: center;
    min-width: 0;
  }
  :global(.game-play-shell:has(.falling-card) .game-stat-row .game-hud-chip:nth-child(2)) {
    display: none;
  }
  :global(.game-play-shell:has(.falling-card) .focus-label-full),
  :global(.game-play-shell:has(.falling-card) .game-best-badge),
  :global(.game-play-shell:has(.falling-card) .focus-goal-text),
  :global(.game-play-shell:has(.falling-card) .focus-progress-meta) {
    display: none;
  }
  :global(.game-play-shell:has(.falling-card) .focus-topbar-center) {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--ss-space-2);
    min-width: 0;
  }
  :global(.game-play-shell:has(.falling-card) .game-stat-row) {
    flex-wrap: nowrap;
    margin-top: 0;
  }
  :global(.game-play-shell:has(.falling-card) .game-hud-chip) {
    height: 32px;
    padding: 0 var(--ss-space-2);
  }
  :global(.game-play-shell:has(.falling-card) .game-hud-chip.is-score) {
    height: 36px;
  }
  /* 卡片与竞技场边距收紧，高度让给棋盘 */
  :global(.focus-arena-main:has(.falling-card)) {
    padding: var(--ss-space-1);
  }
  .falling-card {
    gap: var(--ss-space-1);
    padding: var(--ss-space-1) var(--ss-space-2);
  }
  /* 状态条（暂存/下一个）压矮，预览格同步缩小，暂停钮 44px 不变 */
  .falling-bar-box {
    width: 52px;
    height: 48px;
    --falling-preview-cell: 8px;
  }
  .falling-head-title {
    display: none;
  }
  .game-board-head:has(.falling-bar) {
    align-items: center;
    flex: none;
  }
  .falling-head-chips .game-best-chip {
    display: none;
  }
  .falling-bar {
    display: flex;
    flex: 1;
    min-width: 0;
    gap: var(--ss-space-2);
  }
  .falling-layout {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
  }
  .falling-side {
    display: none;
  }
  .falling-board {
    width: auto;
    height: 100%;
    max-width: 100%;
  }
  .falling-dock-grid {
    display: none;
  }
  /* 按钮加大后收紧坞内边距，棋盘高度不被挤小；左右内边距收紧给移动键让宽 */
  .falling-dock {
    padding-top: var(--ss-space-hairline);
    padding-right: var(--ss-space-2);
    padding-bottom: calc(var(--ss-space-hairline) + env(safe-area-inset-bottom, 0));
    padding-left: var(--ss-space-2);
  }
  .falling-pad {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--ss-space-2);
    width: 100%;
  }
  /* 左右移动使用最多、接触面积最大；加速相对收窄（仍 ≥44px），同排等高不变。
     390 实测约左/右 77px、加速 50px；375 约左/右 71px、加速 46px。 */
  .falling-pad-move {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(64px, 1.55fr) minmax(44px, 1fr) minmax(64px, 1.55fr);
    gap: var(--ss-space-1);
    min-width: 0;
  }
  .falling-pad-action {
    display: flex;
    align-items: flex-end;
    gap: var(--ss-space-2);
    flex: none;
  }
  .falling-key {
    width: 100%;
    height: 76px;
    padding: 0;
    background: var(--surface-sunken);
  }
  .falling-key:active {
    transform: scale(0.94);
    background: var(--surface-selected);
  }
  .falling-key.is-round {
    width: 84px;
    height: 84px;
    flex: none;
    border-radius: var(--ss-radius-pill);
    background: var(--surface-card);
  }
  .falling-key.is-rotate {
    border-color: color-mix(in srgb, var(--accent-cyan) 55%, transparent);
    color: var(--text-primary);
  }
  .falling-key.is-hard {
    width: 68px;
    height: 68px;
    background: var(--surface-card);
  }
}
@media (prefers-reduced-motion: reduce) {
  .falling-board.is-shaking,
  .falling-board.is-grounded,
  .falling-cell.is-spawning,
  .falling-cell.is-locked,
  .falling-cell.is-trail,
  .falling-cell.is-clearing,
  .falling-floater {
    animation-duration: 150ms;
  }
  .falling-board.is-grounded {
    animation-iteration-count: 1;
  }
  .falling-cell {
    transition-duration: 150ms;
  }
}
</style>
