<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import ShapeStage from '@/views/puzzles/stages/ShapeStage.vue';
import ChickenStage from '@/views/puzzles/stages/ChickenStage.vue';
import TreeStage from '@/views/puzzles/stages/TreeStage.vue';
import TriangleStage from '@/views/puzzles/stages/TriangleStage.vue';
import JourneyStage from '@/views/puzzles/stages/JourneyStage.vue';
import TankStage from '@/views/puzzles/stages/TankStage.vue';
import QueueStage from '@/views/puzzles/stages/QueueStage.vue';
import BalanceStage from '@/views/puzzles/stages/BalanceStage.vue';
import SegmentStage from '@/views/puzzles/stages/SegmentStage.vue';
import CombinationStage from '@/views/puzzles/stages/CombinationStage.vue';
import SubstitutionStage from '@/views/puzzles/stages/SubstitutionStage.vue';
import AverageStage from '@/views/puzzles/stages/AverageStage.vue';
import AreaStage from '@/views/puzzles/stages/AreaStage.vue';
import RemainderStage from '@/views/puzzles/stages/RemainderStage.vue';
import { buildDemo } from '@/core/puzzles/demoScript';
import {
  isSolidRect,
  makeRect,
  occupiedSet,
  tallyShapes,
  type FoundRect,
  type GridCell,
} from '@/core/puzzles/geometry';
import { PUZZLE_BANK, problemsByGrade } from '@/data/puzzles/bank';
import { getTriFigure } from '@/data/puzzles/figures';
import { chineseVoiceReady } from '@/infrastructure/audio/narrator';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { useMath24Store } from '@/stores/useMath24Store';
import { usePuzzlePlayer } from '@/views/puzzles/usePuzzlePlayer';

const SEEN_KEY = 'starsprout.puzzle.seen.v1';

const props = defineProps<{
  id: string;
}>();

const router = useRouter();
const math24 = useMath24Store();

const seen = ref<string[]>(loadSeen());
const guided = ref(false);
const moreMenuOpen = ref(false);
const anchor = ref<GridCell | null>(null);
const hover = ref<GridCell | null>(null);
const foundKeys = ref<string[]>([]);
const hint = ref<FoundRect | null>(null);
const triFound = ref<string[]>([]);
const flash = ref('');
const voiceHint = ref('');
let flashTimer = 0;

const problem = computed(() => {
  const found = PUZZLE_BANK.find((item) => item.id === props.id) ?? PUZZLE_BANK[0];
  if (!found) throw new Error('思维题库是空的');
  return found;
});

const gradeProblems = computed(() => problemsByGrade(problem.value.grade));
const currentGradeIndex = computed(() =>
  Math.max(
    0,
    gradeProblems.value.findIndex((item) => item.id === problem.value.id),
  ),
);
const prevProblem = computed(() =>
  currentGradeIndex.value > 0 ? (gradeProblems.value[currentGradeIndex.value - 1] ?? null) : null,
);
const nextProblem = computed(() =>
  currentGradeIndex.value < gradeProblems.value.length - 1
    ? (gradeProblems.value[currentGradeIndex.value + 1] ?? null)
    : null,
);

const steps = computed(() => buildDemo(problem.value));
const reduced = computed(() => math24.settings.reducedMotion);
const voiceAllowed = computed(() => math24.settings.soundEnabled);

const player = usePuzzlePlayer(steps, reduced, voiceAllowed, () => {
  markSeen(problem.value.id);
  soundEngine.playSolved();
});

const current = computed(() => (guided.value ? player.current.value : null));
const stepProgressPct = computed(() =>
  guided.value && steps.value.length > 0 ? Math.round(((player.stepIndex.value + 1) / steps.value.length) * 100) : 0,
);
const shapePhase = computed(() => (current.value?.cue.type === 'shape' ? current.value.cue.phase : 'intro'));
const targets = computed(() => {
  if (problem.value.kind !== 'shape') return [];
  return tallyShapes(problem.value.cells)
    .groups.filter((group) => {
      if (problem.value.kind !== 'shape') return false;
      if (problem.value.ask === 'squares') return group.square;
      if (problem.value.ask === 'longs') return !group.square;
      return true;
    })
    .flatMap((group) => group.rects);
});
const foundRects = computed(() => targets.value.filter((rect) => foundKeys.value.includes(rect.key)));
const preview = computed(() => {
  if (problem.value.kind !== 'shape' || !anchor.value || !hover.value) return null;
  if (anchor.value.r === hover.value.r && anchor.value.c === hover.value.c) return null;
  const rect = makeRect(anchor.value.r, anchor.value.c, hover.value.r, hover.value.c);
  return {
    rect,
    solid: isSolidRect(occupiedSet(problem.value.cells), rect.r1, rect.c1, rect.r2, rect.c2),
  };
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
  const name = rect.square ? `边长 ${rect.rows} 的正方形` : `高 ${rect.rows}、宽 ${rect.cols} 的长方形`;
  return `第 ${player.sweepIndex.value + 1} / ${step.cue.rects.length} 个 · ${name}`;
});

watch(
  () => problem.value.id,
  () => {
    guided.value = false;
    moreMenuOpen.value = false;
    anchor.value = null;
    hover.value = null;
    foundKeys.value = [];
    hint.value = null;
    triFound.value = [];
    flash.value = '';
  },
);

watch(
  () => [guided.value, player.stepIndex.value] as const,
  ([isGuided, index]) => {
    if (isGuided && index >= steps.value.length - 1 && steps.value.length > 0) {
      markSeen(problem.value.id);
    }
  },
);

function startGuided(autoPlay: boolean): void {
  guided.value = true;
  soundEngine.playMerge('+');
  if (autoPlay) {
    player.replay();
  } else {
    player.go(0);
  }
}

function resetToThink(): void {
  if (player.playing.value) player.toggle();
  player.go(0);
  moreMenuOpen.value = false;
  guided.value = false;
  soundEngine.playUndo();
}

function jumpToStep(index: number): void {
  moreMenuOpen.value = false;
  player.go(index);
}

function refreshVoices(): void {
  const ready = chineseVoiceReady();
  voiceHint.value = ready === false ? '这台设备没有中文语音，讲解会显示在字幕里。' : '';
}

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

function backToList(): void {
  soundEngine.playUndo();
  void router.push({ name: 'puzzles', query: { grade: String(problem.value.grade) } });
}

function goHome(): void {
  void router.push({ name: 'home' });
}

function goProblem(id: string): void {
  soundEngine.playSelect();
  void router.replace({ name: 'puzzle-play', params: { id } });
}

function toggleEyeCare(): void {
  const next = !math24.settings.eyeCareMode;
  void math24.updateSettings({ eyeCareMode: next });
  math24.showToast(next ? '已开启护眼模式（豆沙绿低蓝光）' : '已切换回深空宇宙模式', 'success');
}

function toggleSound(): void {
  void math24.updateSettings({ soundEnabled: !math24.settings.soundEnabled });
}

function onPick(cell: GridCell): void {
  if (problem.value.kind !== 'shape') return;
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
  if (problem.value.kind !== 'triangles') return;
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

function handleKeyDown(e: KeyboardEvent): void {
  if (math24.modal !== 'none') return;
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (e.key === 'Escape') {
    e.preventDefault();
    backToList();
  } else if (e.key === ' ') {
    e.preventDefault();
    if (!guided.value) startGuided(true);
    else player.toggle();
  } else if (e.key === 'ArrowLeft' && guided.value) {
    e.preventDefault();
    if (player.stepIndex.value > 0) player.prev();
  } else if (e.key === 'ArrowRight' && guided.value) {
    e.preventDefault();
    if (player.stepIndex.value < steps.value.length - 1) player.next();
  }
}

onMounted(() => {
  refreshVoices();
  window.speechSynthesis?.addEventListener('voiceschanged', refreshVoices);
  window.addEventListener('keydown', handleKeyDown);
});

onBeforeUnmount(() => {
  window.speechSynthesis?.removeEventListener('voiceschanged', refreshVoices);
  window.removeEventListener('keydown', handleKeyDown);
  if (flashTimer) window.clearTimeout(flashTimer);
});
</script>

<template>
  <div class="focus-arena-shell">
    <!-- 顶部精简状态栏 -->
    <header class="focus-topbar">
      <div class="focus-topbar-left">
        <button class="focus-topbar-btn focus-back-btn" title="返回思维题库 (Esc)" @click="backToList">
          <ControlIconSvg name="arrow-left" />
          <span class="focus-label-full">返回题库</span><span class="focus-label-short">返回</span>
        </button>
        <span
          class="world-badge focus-tier-badge focus-mobile-hide"
          style="background: linear-gradient(135deg, #0ea5e9, #7c3aed)"
        >
          {{ problem.grade }} 年级 · {{ problem.topic }}
        </span>
        <span
          v-if="seen.includes(problem.id)"
          class="step-chip focus-mobile-hide"
          style="border-color: var(--accent-emerald); color: #6ee7b7"
        >
          <ControlIconSvg name="check" :size="13" />
          已听完
        </span>
      </div>

      <div class="focus-topbar-center">
        <div class="focus-progress-meta">
          <span class="focus-progress-title">
            {{ problem.title }}（{{ currentGradeIndex + 1 }}/{{ gradeProblems.length }}）
            <em v-if="seen.includes(problem.id)" class="focus-seen-inline">
              <ControlIconSvg name="check" :size="12" />
            </em>
          </span>
          <span class="focus-score-text">
            <ControlIconSvg v-if="!guided" name="help" :size="13" />
            {{ guided ? `步骤 ${player.stepIndex.value + 1}/${steps.length}` : '思考中' }}
          </span>
        </div>
        <div class="hud-progress-track focus-progress-track">
          <div class="hud-progress-fill" :style="{ width: `${stepProgressPct}%` }"></div>
        </div>
      </div>

      <div class="focus-topbar-right">
        <button
          class="focus-topbar-btn focus-nav-step-btn"
          :disabled="!prevProblem"
          title="上一题"
          aria-label="上一题"
          @click="prevProblem && goProblem(prevProblem.id)"
        >
          <ControlIconSvg name="chevron-left" />
        </button>
        <button
          class="focus-topbar-btn focus-nav-step-btn"
          :disabled="!nextProblem"
          title="下一题"
          aria-label="下一题"
          @click="nextProblem && goProblem(nextProblem.id)"
        >
          <ControlIconSvg name="chevron-right" />
        </button>
        <button class="focus-topbar-btn focus-util-btn" title="返回首页" aria-label="返回首页" @click="goHome">
          <ControlIconSvg name="home" />
        </button>
        <button
          class="focus-topbar-btn focus-util-btn"
          :class="{ 'eye-care-on': math24.settings.eyeCareMode }"
          title="切换护眼模式"
          aria-label="切换护眼模式"
          @click="toggleEyeCare"
        >
          <ControlIconSvg name="leaf" />
        </button>
        <button class="focus-topbar-btn focus-util-btn" title="切换音效" aria-label="切换音效" @click="toggleSound">
          <ControlIconSvg :name="math24.settings.soundEnabled ? 'volume-on' : 'volume-off'" />
        </button>
      </div>
    </header>

    <!-- 中央聚焦动画与作答舞台 -->
    <div class="focus-arena-main">
      <div class="puzzle-paper focus-puzzle-paper">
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
          v-else-if="problem.kind === 'tank'"
          :problem="problem"
          :step="current"
          :playing="player.playing.value"
          :reduced="reduced"
          :pace="player.slow.value ? 1.3 : 1"
        />
        <QueueStage
          v-else-if="problem.kind === 'queue'"
          :problem="problem"
          :step="current"
          :playing="player.playing.value"
        />
        <BalanceStage
          v-else-if="problem.kind === 'balance'"
          :problem="problem"
          :step="current"
          :playing="player.playing.value"
        />
        <CombinationStage
          v-else-if="problem.kind === 'combination'"
          :problem="problem"
          :step="current"
          :playing="player.playing.value"
        />
        <SubstitutionStage
          v-else-if="problem.kind === 'substitution'"
          :problem="problem"
          :step="current"
          :playing="player.playing.value"
        />
        <AverageStage
          v-else-if="problem.kind === 'average'"
          :problem="problem"
          :step="current"
          :playing="player.playing.value"
        />
        <AreaStage
          v-else-if="problem.kind === 'area'"
          :problem="problem"
          :step="current"
          :playing="player.playing.value"
        />
        <RemainderStage
          v-else-if="problem.kind === 'remainder'"
          :problem="problem"
          :step="current"
          :playing="player.playing.value"
          :sweep-index="player.sweepIndex.value"
        />
        <SegmentStage v-else :problem="problem" :step="current" :playing="player.playing.value" />

        <div
          v-if="guided && problem.formula && player.stepIndex.value >= steps.length - 1"
          class="puzzle-takeaway-card"
        >
          <span class="focus-inline-icon-title">
            <ControlIconSvg name="lightbulb" :size="15" />
            举一反三核心口诀
          </span>
          <strong>{{ problem.formula }}</strong>
        </div>

        <p v-if="flash" class="puzzle-flash">{{ flash }}</p>
        <div v-if="problem.kind === 'shape'" class="practice-row">
          <span>
            {{ guided ? `自己圈：${foundKeys.length} / ${targets.length}` : `已自己圈出：${foundKeys.length} 个图形` }}
          </span>
          <button class="btn-soft" @click="showHint">
            <ControlIconSvg name="lightbulb" :size="15" />
            帮我找下一个
          </button>
          <button
            class="btn-soft"
            @click="
              foundKeys = [];
              hint = null;
            "
          >
            清空
          </button>
        </div>
      </div>
    </div>

    <!-- 底部固定讲解与控制坞 -->
    <footer class="focus-bottom-dock focus-puzzle-dock">
      <!-- 未开始引导前：先让小朋友独立思考 & 动手试一试 -->
      <div v-if="!guided" class="focus-dock-inner focus-dock-feedback focus-think-dock">
        <div class="focus-feedback-copy">
          <div class="focus-feedback-title" style="color: var(--accent-gold)">
            <span class="focus-feedback-icon">
              <ControlIconSvg name="help" :size="20" />
            </span>
            <span>先自己想一想，也可以在上方动手试一试！</span>
          </div>
          <p class="focus-feedback-explain focus-mobile-hide">
            想好了答案，或者遇到困难时，点击右侧按钮开始一步步动画引导~
          </p>
        </div>
        <div class="focus-feedback-actions">
          <button class="btn-soft focus-step-btn" @click="startGuided(false)">
            <ControlIconSvg name="footprints" :size="15" />
            一步步看
          </button>
          <button class="btn-cosmic btn-gold focus-play-btn" @click="startGuided(true)">
            <ControlIconSvg name="sparkle" :size="15" />
            开始分步引导
            <kbd class="kbd-hint kbd-on-primary">Space</kbd>
          </button>
        </div>
      </div>

      <!-- 已进入分步引导模式（极简单行视频播放器风格控制栏，把空间留给题目与动画） -->
      <div v-else class="focus-dock-inner puzzle-mini-dock">
        <!-- 可点击的细条步骤进度点 -->
        <div class="mini-step-dots" role="tablist" aria-label="讲解步骤进度">
          <button
            v-for="(step, index) in steps"
            :key="step.id"
            class="mini-step-dot"
            :class="{
              active: index === player.stepIndex.value,
              passed: index < player.stepIndex.value,
            }"
            :title="`${index + 1}. ${step.title}`"
            :aria-label="`跳到第 ${index + 1} 步：${step.title}`"
            @click="jumpToStep(index)"
          ></button>
        </div>

        <p class="dock-caption mini-dock-caption">
          <span class="mini-step-tag">{{ player.stepIndex.value + 1 }}/{{ steps.length }} {{ current?.title }}</span>
          {{ current?.say }}
        </p>
        <p v-if="voiceHint" class="dock-note">{{ voiceHint }}</p>

        <!-- 单行精简控制条 -->
        <div class="mini-player-bar">
          <button
            class="mini-ctrl-btn"
            :disabled="player.stepIndex.value === 0"
            title="上一步 (←)"
            aria-label="上一步"
            @click="player.prev()"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <button class="btn-cosmic mini-play-btn" @click="player.toggle()">
            <ControlIconSvg :name="player.playing.value ? 'pause' : 'play'" :size="14" />
            {{ player.playing.value ? '暂停' : '播放讲解' }}
          </button>

          <button
            class="mini-ctrl-btn"
            :disabled="player.stepIndex.value >= steps.length - 1"
            title="下一步 (→)"
            aria-label="下一步"
            @click="player.next()"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>

          <button class="mini-ctrl-btn" title="重播本动画" aria-label="重播" @click="player.replay()">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.3"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>

          <div class="mini-more-wrap">
            <button
              class="mini-ctrl-btn"
              :class="{ active: moreMenuOpen }"
              title="步骤目录与语音设置"
              aria-label="更多设置"
              @click="moreMenuOpen = !moreMenuOpen"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.3"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="19" cy="12" r="1.5" />
                <circle cx="5" cy="12" r="1.5" />
              </svg>
            </button>

            <!-- 折叠气泡菜单：放低频选项与步骤跳转 -->
            <div v-if="moreMenuOpen" class="mini-more-popover">
              <div class="mini-popover-row">
                <button
                  class="btn-soft mini-pop-chip"
                  :class="{ 'active-chip': player.voiceOn.value }"
                  @click="toggleVoice"
                >
                  <ControlIconSvg :name="player.voiceOn.value ? 'volume-on' : 'volume-off'" :size="14" />
                  {{ player.voiceOn.value ? '语音开' : '语音关' }}
                </button>
                <button
                  class="btn-soft mini-pop-chip"
                  :class="{ 'active-chip': player.slow.value }"
                  @click="toggleSlow"
                >
                  <ControlIconSvg :name="player.slow.value ? 'slow' : 'bolt'" :size="14" />
                  {{ player.slow.value ? '慢速' : '正常' }}
                </button>
                <button class="btn-soft mini-pop-chip" @click="resetToThink">
                  <ControlIconSvg name="eye-off" :size="14" />
                  重新思考
                </button>
              </div>
              <div class="mini-popover-steps">
                <button
                  v-for="(step, index) in steps"
                  :key="step.id"
                  class="step-chip"
                  :class="{ active: index === player.stepIndex.value }"
                  @click="jumpToStep(index)"
                >
                  {{ index + 1 }}. {{ step.title }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>
