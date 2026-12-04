<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ShapeStage from '@/views/puzzles/stages/ShapeStage.vue';
import ChickenStage from '@/views/puzzles/stages/ChickenStage.vue';
import TreeStage from '@/views/puzzles/stages/TreeStage.vue';
import TriangleStage from '@/views/puzzles/stages/TriangleStage.vue';
import JourneyStage from '@/views/puzzles/stages/JourneyStage.vue';
import TankStage from '@/views/puzzles/stages/TankStage.vue';
import { buildDemo } from '@/core/puzzles/demoScript';
import {
  isSolidRect,
  makeRect,
  occupiedSet,
  tallyShapes,
  type FoundRect,
  type GridCell,
} from '@/core/puzzles/geometry';
import { GRADE_META, PUZZLE_BANK, problemsByGrade } from '@/data/puzzles/bank';
import { getTriFigure } from '@/data/puzzles/figures';
import { chineseVoiceReady } from '@/infrastructure/audio/narrator';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useMath24Store } from '@/stores/useMath24Store';
import type { GradeId } from '@/core/puzzles/types';
import { usePuzzlePlayer } from '@/views/puzzles/usePuzzlePlayer';

const SEEN_KEY = 'starsprout.puzzle.seen.v1';
const math24 = useMath24Store();
const grade = ref<GradeId>(1);
const selectedId = ref(PUZZLE_BANK[0]?.id ?? '');
const seen = ref<string[]>(loadSeen());
const anchor = ref<GridCell | null>(null);
const hover = ref<GridCell | null>(null);
const foundKeys = ref<string[]>([]);
const hint = ref<FoundRect | null>(null);
const triFound = ref<string[]>([]);
const flash = ref('');
const voiceHint = ref<string>('');
let flashTimer = 0;

const gradeProblems = computed(() => problemsByGrade(grade.value));
const problem = computed(() => {
  const found =
    PUZZLE_BANK.find((item) => item.id === selectedId.value) ??
    gradeProblems.value[0] ??
    PUZZLE_BANK[0];
  if (!found) throw new Error('思维题库是空的');
  return found;
});
const steps = computed(() => (problem.value ? buildDemo(problem.value) : []));
const reduced = computed(() => math24.settings.reducedMotion);
const voiceAllowed = computed(() => math24.settings.soundEnabled);

const player = usePuzzlePlayer(steps, reduced, voiceAllowed, () => {
  if (problem.value) markSeen(problem.value.id);
  soundEngine.playSolved();
});

const current = computed(() => player.current.value);
const shapePhase = computed(() =>
  current.value?.cue.type === 'shape' ? current.value.cue.phase : 'intro',
);
const targets = computed(() => {
  if (problem.value?.kind !== 'shape') return [];
  return tallyShapes(problem.value.cells).groups
    .filter((group) => {
      if (problem.value?.kind !== 'shape') return false;
      if (problem.value.ask === 'squares') return group.square;
      if (problem.value.ask === 'longs') return !group.square;
      return true;
    })
    .flatMap((group) => group.rects);
});
const foundRects = computed(() => targets.value.filter((rect) => foundKeys.value.includes(rect.key)));
const preview = computed(() => {
  if (problem.value?.kind !== 'shape' || !anchor.value || !hover.value) return null;
  if (anchor.value.r === hover.value.r && anchor.value.c === hover.value.c) return null;
  const rect = makeRect(anchor.value.r, anchor.value.c, hover.value.r, hover.value.c);
  return { rect, solid: isSolidRect(occupiedSet(problem.value.cells), rect.r1, rect.c1, rect.r2, rect.c2) };
});
const activeRect = computed(() => {
  const step = current.value;
  if (!step || step.cue.type !== 'shape' || step.cue.phase !== 'sweep') return null;
  return step.cue.rects[player.sweepIndex.value] ?? null;
});
const sweepText = computed(() => {
  const step = current.value;
  if (!step || step.cue.type !== 'shape' || step.cue.phase !== 'sweep') return '';
  const rect = step.cue.rects[player.sweepIndex.value];
  if (!rect) return '';
  const name = rect.square
    ? `边长 ${rect.rows} 的正方形`
    : `高 ${rect.rows}、宽 ${rect.cols} 的长方形`;
  return `第 ${player.sweepIndex.value + 1} / ${step.cue.rects.length} 个 · ${name}`;
});
const heardCount = computed(
  () => gradeProblems.value.filter((item) => seen.value.includes(item.id)).length,
);

watch(
  () => problem.value?.id,
  () => {
    anchor.value = null;
    hover.value = null;
    foundKeys.value = [];
    hint.value = null;
    triFound.value = [];
    flash.value = '';
  },
);

watch(
  () => player.stepIndex.value,
  (index) => {
    if (problem.value && index >= steps.value.length - 1 && steps.value.length > 0) {
      markSeen(problem.value.id);
    }
  },
);

function refreshVoices(): void {
  const ready = chineseVoiceReady();
  voiceHint.value = ready === false ? '这台设备没有中文语音，讲解会显示在字幕里。' : '';
}

onMounted(() => {
  refreshVoices();
  window.speechSynthesis?.addEventListener('voiceschanged', refreshVoices);
});

onBeforeUnmount(() => {
  window.speechSynthesis?.removeEventListener('voiceschanged', refreshVoices);
  if (flashTimer) window.clearTimeout(flashTimer);
});

function loadSeen(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

function markSeen(id: string): void {
  if (seen.value.includes(id)) return;
  seen.value = [...seen.value, id];
  localStorage.setItem(SEEN_KEY, JSON.stringify(seen.value));
}

function showFlash(text: string): void {
  flash.value = text;
  if (flashTimer) window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    flash.value = '';
  }, 2400);
}

function selectGrade(id: GradeId): void {
  grade.value = id;
  const first = problemsByGrade(id)[0];
  if (first) selectedId.value = first.id;
  soundEngine.playSelect();
}

function selectProblem(id: string): void {
  selectedId.value = id;
  soundEngine.playSelect();
}

function onPick(cell: GridCell): void {
  if (problem.value?.kind !== 'shape') return;
  if (!anchor.value) {
    anchor.value = cell;
    soundEngine.playSelect();
    return;
  }
  if (anchor.value.r === cell.r && anchor.value.c === cell.c) {
    anchor.value = null;
    return;
  }
  const rect = makeRect(anchor.value.r, anchor.value.c, cell.r, cell.c);
  anchor.value = null;
  if (!isSolidRect(occupiedSet(problem.value.cells), rect.r1, rect.c1, rect.r2, rect.c2)) {
    soundEngine.playWrong();
    showFlash('这里有缺口，圈不住一个完整的图形。');
    return;
  }
  const wanted = targets.value.some((item) => item.key === rect.key);
  if (!wanted) {
    soundEngine.playWrong();
    showFlash(rect.square ? '这是正方形。这道题现在要找的是另一类。' : '这是长方形。这道题先只数正方形。');
    return;
  }
  if (foundKeys.value.includes(rect.key)) {
    soundEngine.playUndo();
    showFlash('这个已经圈过了。');
    return;
  }
  foundKeys.value = [...foundKeys.value, rect.key];
  if (hint.value?.key === rect.key) hint.value = null;
  if (foundKeys.value.length === targets.value.length) {
    soundEngine.playSolved();
    showFlash('全部找齐了！');
    return;
  }
  soundEngine.playMerge('+');
}

function showHint(): void {
  const next = targets.value.find((rect) => !foundKeys.value.includes(rect.key)) ?? null;
  hint.value = next;
  if (!next) showFlash('这一题的图形都找到了。');
  else soundEngine.playSelect();
}

function onTri(id: string): void {
  if (problem.value?.kind !== 'triangles') return;
  if (triFound.value.includes(id)) {
    triFound.value = triFound.value.filter((item) => item !== id);
    soundEngine.playUndo();
    return;
  }
  triFound.value = [...triFound.value, id];
  const total = getTriFigure(problem.value.figureId).triangles.length;
  if (triFound.value.length === total) {
    soundEngine.playSolved();
    showFlash('三角形都点到了！');
    return;
  }
  soundEngine.playSelect();
}

function toggleVoice(): void {
  player.voiceOn.value = !player.voiceOn.value;
  soundEngine.playSelect();
}

function toggleSlow(): void {
  player.slow.value = !player.slow.value;
  soundEngine.playSelect();
}
</script>

<template>
  <section v-if="problem" class="puzzle-lab">
    <header class="puzzle-intro">
      <div>
        <p class="puzzle-kicker">小学六年 · 原创思维题 · anime.js 动画</p>
        <h1>思维动画馆</h1>
        <p>
          这里按一到六年级，把数图形、鸡兔同笼、植树、行程和工程做成可以动手玩的讲解。
          题型跟课堂里的《举一反三》同一路，题目是我们自己编的，每道都有分步动画和中文语音。
        </p>
      </div>
      <div class="puzzle-progress">
        <b>{{ seen.length }}</b>
        <span>题已听完 / 共 {{ PUZZLE_BANK.length }} 题</span>
      </div>
    </header>

    <div class="puzzle-grades" role="tablist" aria-label="年级">
      <button
        v-for="item in GRADE_META"
        :key="item.id"
        class="grade-tab"
        :class="{ active: grade === item.id }"
        @click="selectGrade(item.id)"
      >
        <strong>{{ item.label }}</strong>
        <small>{{ item.hint }}</small>
      </button>
    </div>

    <div class="puzzle-layout">
      <aside class="puzzle-list" :aria-label="`${grade}年级题目`">
        <p class="list-meta">本年级已听完 {{ heardCount }} / {{ gradeProblems.length }}</p>
        <button
          v-for="item in gradeProblems"
          :key="item.id"
          class="puzzle-item"
          :class="{ active: item.id === problem.id, seen: seen.includes(item.id) }"
          @click="selectProblem(item.id)"
        >
          <span class="item-topic">{{ item.topic }}</span>
          <strong>{{ item.title }}</strong>
          <em v-if="seen.includes(item.id)">已听完</em>
        </button>
      </aside>

      <div class="puzzle-main">
        <div class="puzzle-paper">
          <div class="puzzle-q">
            <span>{{ problem.grade }} 年级 · {{ problem.topic }}</span>
            <h2>{{ problem.title }}</h2>
            <p>{{ problem.question }}</p>
          </div>

          <ShapeStage
            v-if="problem.kind === 'shape'"
            :cells="problem.cells"
            :phase="shapePhase"
            :ask="problem.ask"
            :grade="problem.grade"
            :active="activeRect"
            :found="foundRects"
            :preview="preview"
            :hint="hint"
            :anchor-key="anchor ? `${anchor.r},${anchor.c}` : null"
            :sweep-text="sweepText"
            :reduced="reduced"
            @pick="onPick"
            @hover="hover = $event"
          />
          <ChickenStage
            v-else-if="problem.kind === 'chicken'"
            :problem="problem"
            :step="current"
            :playing="player.playing.value"
            :reduced="reduced"
            :pace="player.slow.value ? 1.3 : 1"
          />
          <TreeStage
            v-else-if="problem.kind === 'trees'"
            :problem="problem"
            :step="current"
            :playing="player.playing.value"
            :reduced="reduced"
          />
          <TriangleStage
            v-else-if="problem.kind === 'triangles'"
            :problem="problem"
            :step="current"
            :sweep-index="player.sweepIndex.value"
            :found-ids="triFound"
            @pick="onTri"
          />
          <JourneyStage
            v-else-if="problem.kind === 'journey'"
            :problem="problem"
            :step="current"
            :playing="player.playing.value"
            :reduced="reduced"
            :pace="player.slow.value ? 1.3 : 1"
          />
          <TankStage
            v-else
            :problem="problem"
            :step="current"
            :playing="player.playing.value"
            :reduced="reduced"
            :pace="player.slow.value ? 1.3 : 1"
          />

          <p v-if="flash" class="puzzle-flash">{{ flash }}</p>
          <div v-if="problem.kind === 'shape'" class="practice-row">
            <span>自己圈：{{ foundKeys.length }} / {{ targets.length }}</span>
            <button class="btn-soft" @click="showHint">帮我找下一个</button>
            <button class="btn-soft" @click="foundKeys = []; hint = null">清空</button>
          </div>
        </div>

        <div class="puzzle-dock">
          <p class="dock-caption">{{ current?.say }}</p>
          <p v-if="voiceHint" class="dock-note">{{ voiceHint }}</p>
          <div class="dock-actions">
            <button class="btn-soft" :disabled="player.stepIndex.value === 0" @click="player.prev()">上一步</button>
            <button class="btn-cosmic" @click="player.toggle()">
              {{ player.playing.value ? '暂停' : '播放讲解' }}
            </button>
            <button
              class="btn-soft"
              :disabled="player.stepIndex.value >= steps.length - 1"
              @click="player.next()"
            >
              下一步
            </button>
            <button class="btn-soft" @click="player.replay()">重播</button>
            <button class="btn-soft" :class="{ 'active-chip': player.voiceOn.value }" @click="toggleVoice">
              {{ player.voiceOn.value ? '语音开' : '语音关' }}
            </button>
            <button class="btn-soft" :class="{ 'active-chip': player.slow.value }" @click="toggleSlow">
              {{ player.slow.value ? '慢速' : '正常语速' }}
            </button>
          </div>
          <div class="step-row" aria-label="讲解步骤">
            <button
              v-for="(step, index) in steps"
              :key="step.id"
              class="step-chip"
              :class="{ active: index === player.stepIndex.value }"
              @click="player.go(index)"
            >
              {{ index + 1 }}. {{ step.title }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
