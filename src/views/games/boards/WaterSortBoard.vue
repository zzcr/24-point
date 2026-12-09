<script setup lang="ts">
import { computed, ref } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import {
  createWaterSortGame,
  getWaterSortShape,
  isTubeComplete,
  selectWaterTube,
  type WaterSortDifficulty,
  type WaterSortState,
} from '@/core/games/watersort';

const emit = defineEmits<{
  status: [payload: { score?: number; moves?: number; playing?: boolean; label?: string }];
  result: [result: { won: boolean; moves?: number }];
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
  { id: 'easy', label: '简单', sizeLabel: '4 色', hint: '6 瓶 · 2 个空瓶', icon: 'sparkle' },
  { id: 'medium', label: '中等', sizeLabel: '5 色', hint: '7 瓶 · 2 个空瓶', icon: 'target' },
  { id: 'hard', label: '困难', sizeLabel: '6 色', hint: '8 瓶 · 2 个空瓶', icon: 'flame' },
];

const started = ref(false);
const difficulty = ref<WaterSortDifficulty>('easy');
const state = ref<WaterSortState>(createWaterSortGame(Date.now(), 'easy'));
const history = ref<WaterSortState[]>([]);
const overlay = ref(false);
const resultEmitted = ref(false);

const difficultyLabel = computed(
  () => DIFFICULTY_OPTIONS.find((option) => option.id === difficulty.value)?.label ?? '简单',
);
const shape = computed(() => getWaterSortShape(state.value.difficulty));
const boardStyle = computed(() => ({
  '--water-capacity': String(state.value.capacity),
}));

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
    label: started.value ? `${difficultyLabel.value} · ${shape.value.colors} 色` : '把颜色倒整齐',
  });
}

function startGame(nextDifficulty: WaterSortDifficulty, notify: boolean): void {
  difficulty.value = nextDifficulty;
  state.value = createWaterSortGame(Date.now() ^ (Math.random() * 0x100000000), nextDifficulty);
  history.value = [];
  overlay.value = false;
  resultEmitted.value = false;
  started.value = true;
  if (notify) emit('new-game');
  emitStatus(true);
}

function changeDifficulty(): void {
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
  overlay.value = true;
  emitStatus(false);
  emit('result', { won: true, moves: next.moves });
}

function onTubeClick(index: number): void {
  if (!started.value || overlay.value || state.value.won) return;
  const before = cloneState(state.value);
  const result = selectWaterTube(state.value, index);

  if (result.kind === 'ignored') return;

  if (result.kind === 'blocked') {
    soundEngine.playWrong();
    return;
  }

  if (result.kind === 'select' || result.kind === 'deselect') {
    state.value = result.state;
    soundEngine.playSelect();
    emitStatus(true);
    return;
  }

  history.value = [...history.value, before].slice(-50);
  state.value = result.state;
  soundEngine.playMerge('+');
  emitStatus(true);
  finishIfWon(result.state);
}

function undo(): void {
  const previous = history.value[history.value.length - 1];
  if (!previous || overlay.value) return;
  history.value = history.value.slice(0, -1);
  state.value = previous;
  soundEngine.playUndo();
  emitStatus(true);
}

function tubeLayers(tube: readonly number[]): Array<number | null> {
  const layers: Array<number | null> = Array.from({ length: state.value.capacity }, () => null);
  tube.forEach((color, index) => {
    layers[index] = color;
  });
  return layers;
}

defineExpose({ restart });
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
          <div class="watersort-board" role="group" aria-label="颜色排序瓶架" :style="boardStyle">
            <button
              v-for="(tube, index) in state.tubes"
              :key="index"
              class="watersort-tube"
              :class="{
                'is-selected': state.selected === index,
                'is-complete': isTubeComplete(tube, state.capacity) && tube.length > 0,
                'is-empty': tube.length === 0,
              }"
              :aria-label="`第 ${index + 1} 瓶，${tube.length} 层`"
              :aria-pressed="state.selected === index"
              @click="onTubeClick(index)"
            >
              <span class="watersort-tube-glass">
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
        <p class="game-hint-line">先点源瓶，再点目标瓶；空瓶可以暂时存放颜色</p>
      </template>

      <div v-if="overlay" class="game-overlay">
        <div class="game-overlay-card">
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
        </div>
      </div>
    </div>
  </div>

  <footer v-if="started && !overlay" class="focus-bottom-dock game-dock">
    <div class="game-dock-inner">
      <div class="game-dock-side">
        <p class="game-dock-tip">{{ difficultyLabel }} · 每瓶倒成同一种颜色</p>
        <div class="game-dock-actions">
          <button class="btn-soft" :disabled="history.length === 0" @click="undo">
            <ControlIconSvg name="arrow-left" :size="14" />
            撤销
          </button>
          <button class="btn-soft" @click="restart">
            <ControlIconSvg name="refresh" :size="14" />
            重开
          </button>
          <button class="btn-soft" @click="changeDifficulty">
            <ControlIconSvg name="refresh" :size="14" />
            难度
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>
