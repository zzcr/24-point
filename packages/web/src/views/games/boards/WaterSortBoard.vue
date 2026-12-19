<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useArcadeProgress } from '@/composables/useArcadeProgress';
import { useArcadeConfirm } from '@/composables/useArcadeConfirm';
import type { ArcadeDifficulty } from '@/core/games/types';
import ArcadeConfirmDialog from '../ArcadeConfirmDialog.vue';
import GameCompletionOverlay from '../GameCompletionOverlay.vue';
import { ARCADE_PROGRESS_MAX_HISTORY, validateWaterSortProgress, type WaterSortProgress } from '@/core/games/arcadeProgress';
import {
  canPourWater,
  createWaterSortGame,
  getWaterSortShape,
  isTubeComplete,
  selectWaterTube,
  type WaterSortDifficulty,
  type WaterSortState,
} from '@/core/games/watersort';

const POUR_MS = 320;
const COMPLETE_POP_MS = 420;
const DENIED_MS = 280;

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
  result: [result: { won: boolean; moves?: number; difficulty?: ArcadeDifficulty }];
  'new-game': [];
  leave: [];
}>();

const DIFFICULTY_OPTIONS: readonly {
  id: WaterSortDifficulty;
  label: string;
  sizeLabel: string;
  hint: string;
  icon: ControlIconId;
}[] = [
  { id: 'easy', label: '简单', sizeLabel: '4 色', hint: '颜色少、较整齐，练倒法', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '6 色', hint: '颜色更多，开始碎片化', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '8 色', hint: '高乱序，空瓶更紧俏', icon: 'flame' },
];

// 单局进度持久化：进局先读档，恢复瓶子/步数/撤销栈/计时（选中瓶不存）。
const confirm = useArcadeConfirm();
const progress = useArcadeProgress<WaterSortProgress>('watersort', validateWaterSortProgress);
const restoredProgress = progress.restored;
const restoredData = restoredProgress?.data;

const started = ref(restoredData !== undefined);
const difficulty = ref<WaterSortDifficulty>(restoredData?.state.difficulty ?? 'easy');
const state = ref<WaterSortState>(
  restoredData ? cloneState(restoredData.state) : createWaterSortGame(Date.now(), 'easy'),
);
const history = ref<WaterSortState[]>(restoredData ? restoredData.history.map(cloneState) : []);
const overlay = ref(false);
const resultEmitted = ref(false);
const pouring = ref(false);
const pourFrom = ref<number | null>(null);
const pourTo = ref<number | null>(null);
const poppingComplete = ref<number | null>(null);
const deniedId = ref<number | null>(null);

let pourTimer = 0;
let completeTimer = 0;
let deniedTimer = 0;
let winTimer = 0;

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const shape = computed(() => getWaterSortShape(state.value.difficulty));
const boardStyle = computed(() => ({
  '--water-capacity': String(state.value.capacity),
}));
const targetableIds = computed(() => {
  const selected = state.value.selected;
  if (selected === null || pouring.value) return new Set<number>();
  const ids = new Set<number>();
  state.value.tubes.forEach((_, index) => {
    if (canPourWater(state.value.tubes, selected, index, state.value.capacity)) {
      ids.add(index);
    }
  });
  return ids;
});

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function cloneState(value: WaterSortState): WaterSortState {
  return {
    ...value,
    tubes: value.tubes.map((tube) => [...tube]),
  };
}

function emitStatus(playing: boolean): void {
  emit('status', {
    moves: state.value.moves,
    playing,
    difficulty: difficulty.value,
    label: started.value ? `${difficultyLabel.value} · ${shape.value.colors} 色` : '把颜色倒整齐',
  });
}

function clearPhaseTimers(): void {
  if (pourTimer) window.clearTimeout(pourTimer);
  if (completeTimer) window.clearTimeout(completeTimer);
  if (deniedTimer) window.clearTimeout(deniedTimer);
  if (winTimer) window.clearTimeout(winTimer);
  pourTimer = 0;
  completeTimer = 0;
  deniedTimer = 0;
  winTimer = 0;
  pouring.value = false;
  pourFrom.value = null;
  pourTo.value = null;
  poppingComplete.value = null;
  deniedId.value = null;
}

function progressSnapshot(): { data: WaterSortProgress; moves: number } | null {
  // 未开局或已通关不存档，刷新不复活旧局；选中瓶是瞬态，落盘时归位。
  if (!started.value || state.value.won) return null;
  return {
    data: {
      state: { ...cloneState(state.value), selected: null },
      history: history.value.map((entry) => ({ ...cloneState(entry), selected: null })),
    },
    moves: state.value.moves,
  };
}

function persistProgress(): void {
  const snapshot = progressSnapshot();
  if (snapshot) progress.save(snapshot.data, snapshot.moves);
  else progress.clear();
}

progress.bindSnapshot(progressSnapshot);

function startGame(nextDifficulty: WaterSortDifficulty, notify: boolean): void {
  clearPhaseTimers();
  difficulty.value = nextDifficulty;
  state.value = createWaterSortGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  history.value = [];
  overlay.value = false;
  resultEmitted.value = false;
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
  persistProgress();
}

function changeDifficulty(): void {
  progress.clear();
  clearPhaseTimers();
  started.value = false;
  overlay.value = false;
  resultEmitted.value = false;
  history.value = [];
  emitStatus(false);
}

function restart(): void {
  if (!started.value) return;
  startGame(difficulty.value, true);
}

function finishIfWon(next: WaterSortState): void {
  if (!next.won || resultEmitted.value) return;
  resultEmitted.value = true;
  emitStatus(false);
  emit('result', { won: true, moves: next.moves, difficulty: difficulty.value });
  winTimer = window.setTimeout(() => {
    overlay.value = true;
    winTimer = 0;
  }, POUR_MS + 80);
}

function shakeDenied(index: number): void {
  deniedId.value = index;
  if (deniedTimer) window.clearTimeout(deniedTimer);
  deniedTimer = window.setTimeout(() => {
    deniedId.value = null;
    deniedTimer = 0;
  }, DENIED_MS);
}

const boardRef = ref<HTMLElement | null>(null);

/**
 * 键盘操作（无障碍补齐）：方向键在瓶间移动焦点，Enter/空格由原生按钮触发选瓶/倒水。
 * 瓶架是 flex-wrap 布局，列数随宽度变化，上/下箭头按线性顺序走，与左/右一致。
 */
function focusTube(index: number): void {
  const buttons = boardRef.value?.querySelectorAll<HTMLButtonElement>('.watersort-tube');
  const target = buttons?.[index];
  if (target && !target.disabled) target.focus();
}

function onTubeKeyDown(event: KeyboardEvent, index: number): void {
  const total = state.value.tubes.length;
  let next: number | null = null;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index + 1;
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index - 1;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = total - 1;
  else return;
  event.preventDefault();
  if (next === null || next < 0 || next >= total) return;
  focusTube(next);
}

function onTubeClick(index: number): void {
  if (!started.value || overlay.value || state.value.won || pouring.value) return;
  const before = cloneState(state.value);
  const result = selectWaterTube(state.value, index);

  if (result.kind === 'ignored') return;

  if (result.kind === 'blocked') {
    soundEngine.playWrong();
    vibrate(6);
    shakeDenied(index);
    return;
  }

  if (result.kind === 'select' || result.kind === 'deselect') {
    state.value = result.state;
    soundEngine.playSelect();
    vibrate(6);
    emitStatus(true);
    return;
  }

  history.value = [...history.value, before].slice(-ARCADE_PROGRESS_MAX_HISTORY);
  pouring.value = true;
  pourFrom.value = result.from;
  pourTo.value = result.to;
  state.value = result.state;
  soundEngine.playMerge('+');
  vibrate(8);
  persistProgress();
  emitStatus(true);

  const completedTarget =
    isTubeComplete(result.state.tubes[result.to]!, result.state.capacity) && result.state.tubes[result.to]!.length > 0;

  pourTimer = window.setTimeout(() => {
    pouring.value = false;
    pourFrom.value = null;
    pourTo.value = null;
    pourTimer = 0;

    if (completedTarget) {
      poppingComplete.value = result.to;
      completeTimer = window.setTimeout(() => {
        poppingComplete.value = null;
        completeTimer = 0;
      }, COMPLETE_POP_MS);
    }

    finishIfWon(result.state);
  }, POUR_MS);
}

function undo(): void {
  const previous = history.value[history.value.length - 1];
  if (!previous || overlay.value || pouring.value) return;
  clearPhaseTimers();
  history.value = history.value.slice(0, -1);
  state.value = previous;
  soundEngine.playUndo();
  persistProgress();
  emitStatus(true);
}

function tubeLayers(tube: readonly number[]): Array<number | null> {
  const layers: Array<number | null> = Array.from({ length: state.value.capacity }, () => null);
  tube.forEach((color, index) => {
    layers[index] = color;
  });
  return layers;
}

function tubeClass(index: number, tube: readonly number[]): Record<string, boolean> {
  const complete = isTubeComplete(tube, state.value.capacity) && tube.length > 0;
  return {
    'is-selected': state.value.selected === index,
    'is-complete': complete,
    'is-empty': tube.length === 0,
    'is-targetable': targetableIds.value.has(index),
    'is-pour-from': pourFrom.value === index,
    'is-pour-to': pourTo.value === index,
    'is-complete-pop': poppingComplete.value === index,
    'is-denied': deniedId.value === index,
  };
}


// 防误触：有进度时重开/换难度先确认，没进度直接执行。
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

defineExpose({ restart });

onMounted(() => {
  if (restoredProgress) {
    emit('status', {
      moves: state.value.moves,
      playing: true,
      label: `${difficultyLabel.value} · ${shape.value.colors} 色`,
      elapsedSeconds: restoredProgress.elapsedSeconds,
      restored: true,
      difficulty: difficulty.value,
    });
  }
});

onBeforeUnmount(clearPhaseTimers);
</script>

<template>
  <div class="focus-arena-main game-arena">
    <div class="game-board-card" :class="{ 'is-setup': !started }">
      <div v-if="!started" class="sudoku-start">
        <div class="sudoku-start-brand">
          <div class="sudoku-start-copy">
            <p class="sudoku-start-kicker">益智游戏馆</p>
            <h2>颜色排序</h2>
            <p>把混在一起的颜色倒进瓶子，直到每瓶只有一种颜色。</p>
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
              <i>关卡</i>
            </span>
            <ControlIconSvg class="sudoku-difficulty-arrow" name="chevron-right" :size="16" />
          </button>
        </div>
      </div>

      <template v-else>
        <div class="game-board-head">
          <div>
            <h2>颜色排序</h2>
            <p>{{ difficultyLabel }} · {{ shape.colors }} 色 · {{ state.tubes.length }} 瓶</p>
          </div>
          <div class="sudoku-head-chips">
            <span class="game-best-chip">
              <ControlIconSvg name="footprints" :size="12" />
              已倒 {{ state.moves }} 次
            </span>
          </div>
        </div>

        <div class="game-board-stage">
          <div
            ref="boardRef"
            class="watersort-board"
            :class="{ 'is-pouring': pouring }"
            role="group"
            aria-label="颜色排序瓶架"
            :style="boardStyle"
          >
            <button
              v-for="(tube, index) in state.tubes"
              :key="index"
              class="watersort-tube"
              :class="tubeClass(index, tube)"
              :aria-label="`第 ${index + 1} 瓶，${tube.length} 层`"
              :aria-pressed="state.selected === index"
              :disabled="pouring"
              @click="onTubeClick(index)"
              @keydown="onTubeKeyDown($event, index)"
            >
              <span
                v-if="isTubeComplete(tube, state.capacity) && tube.length > 0"
                class="watersort-cap"
                aria-hidden="true"
              ></span>
              <span class="watersort-tube-neck" aria-hidden="true"></span>
              <span class="watersort-tube-glass">
                <span class="watersort-tube-shine" aria-hidden="true"></span>
                <span
                  v-for="(layer, layerIndex) in tubeLayers(tube)"
                  :key="layerIndex"
                  class="watersort-layer"
                  :class="layer ? `water-color-${layer}` : 'is-air'"
                ></span>
              </span>
              <span class="watersort-tube-base" aria-hidden="true"></span>
            </button>
          </div>
        </div>
        <p class="game-hint-line">
          {{
            state.selected === null
              ? '先点有颜色的瓶子，再点空瓶或顶部同色的瓶子'
              : '再点高亮的目标瓶倒过去；点自己可取消'
          }}
        </p>
      </template>

      <GameCompletionOverlay v-if="overlay">
        <span class="game-overlay-icon">
          <ControlIconSvg name="trophy" :size="26" />
        </span>
        <h3 class="game-overlay-title">颜色都排好了！</h3>
        <p class="game-overlay-text">{{ difficultyLabel }} · 用了 {{ state.moves }} 步，成绩已记入游戏馆。</p>
        <div class="game-overlay-actions">
          <button class="btn-cosmic btn-gold" @click="startGame(difficulty, true)">再来一局</button>
          <button class="btn-soft" @click="changeDifficulty">换难度</button>
          <button class="btn-soft" @click="emit('leave')">返回大厅</button>
        </div>
      </GameCompletionOverlay>
    </div>
  </div>

  <footer v-if="started && !overlay" class="focus-bottom-dock game-dock">
    <div class="game-dock-inner">
      <div class="game-dock-side">
        <p class="game-dock-tip">{{ difficultyLabel }} · 每瓶倒成同一种颜色</p>
        <div class="game-dock-actions">
          <button class="btn-soft" :disabled="history.length === 0 || pouring" @click="undo">
            <ControlIconSvg name="arrow-left" :size="14" />
            撤销
          </button>
          <button class="btn-soft" :disabled="pouring" @click="askRestart">
            <ControlIconSvg name="refresh" :size="14" />
            重开
          </button>
          <button class="btn-soft" :disabled="pouring" @click="askChangeDifficulty">
            <ControlIconSvg name="refresh" :size="14" />
            难度
          </button>
        </div>
      </div>
    </div>
  </footer>
  <ArcadeConfirmDialog :request="confirm.pending.value" @confirm="confirm.confirm" @cancel="confirm.cancel" />
</template>
