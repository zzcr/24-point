<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { GRADE_BAND_LABELS, gradeBandOf, type GradeBand } from '@starsprout/shared/grade';
import { activeGrade } from '@/core/account/guest';
import SceneStage from '@/components/scene/SceneStage.vue';
import XingyaCompanion from '@/components/scene/XingyaCompanion.vue';
import { lifeTheatreLine } from '@/core/scene/xingyaStates';
import { useMath24Store } from '@/stores/useMath24Store';
import { sceneForSubject } from '@/core/scene/sceneCatalog';
import { CHINESE_SCENES } from '@/core/life/chineseScenes';
import { ENGLISH_SCENES } from '@/core/life/englishScenes';
import { LIFE_TASKS } from '@/core/life/lifeTasks';
import { BIOLOGY_SCENES, CHEMISTRY_SCENES, GEOGRAPHY_SCENES } from '@/core/life/scienceScenes';
import { HISTORY_SCENES } from '@/core/life/historyScenes';
import {
  loadLifeState,
  nodeOf,
  sortByFestival,
  saveLifeState,
  type LifeChoice,
  type LifeScene,
  type LifeState,
} from '@/core/life/lifeTheatre';

const route = useRoute();
const math24 = useMath24Store();
const router = useRouter();
const subject = computed(() => String(route.params.subject ?? 'chinese'));
const SCENE_REGISTRY: Record<string, LifeScene[]> = {
  chinese: CHINESE_SCENES,
  english: ENGLISH_SCENES,
  chemistry: CHEMISTRY_SCENES,
  biology: BIOLOGY_SCENES,
  geography: GEOGRAPHY_SCENES,
  history: HISTORY_SCENES,
};
const scenes = computed<LifeScene[]>(() => SCENE_REGISTRY[subject.value] ?? []);
const subjectName = computed(() =>
  subject.value === 'chinese' ? '生活语文' : subject.value === 'english' ? '对话英语' : subject.value === 'history' ? '历史穿越对话' : ['chemistry', 'biology', 'geography'].includes(subject.value) ? '生活科学观察' : '生活任务卡',
);
const tasks = computed(() => sortByFestival(LIFE_TASKS.filter((t) => t.subject === subject.value)));
const tasksDoneCount = computed(() => tasks.value.filter((t) => state.value.tasksDone.includes(t.id)).length);
const myBand = gradeBandOf(activeGrade());

const state = ref<LifeState>(loadLifeState());
const activeScene = ref<LifeScene | null>(null);
const showAlt = ref(false);
const lastTier = ref<'best' | 'ok' | 'retry' | null>(null);
const listRef = ref<HTMLElement | null>(null);

const bands: GradeBand[] = ['low', 'mid', 'high', 'junior'];
const scenesByBand = computed(() =>
  bands
    .map((band) => ({ band, items: sortByFestival(scenes.value.filter((s) => s.band === band)) }))
    .filter((g) => g.items.length > 0),
);
const completedCount = computed(
  () => scenes.value.filter((s) => state.value.completed.includes(s.id)).length,
);
const savedScene = computed(() =>
  state.value.session ? scenes.value.find((s) => s.id === state.value.session?.sceneId) ?? null : null,
);
const currentNode = computed(() =>
  activeScene.value && state.value.session
    ? nodeOf(activeScene.value, state.value.session.nodeId)
    : null,
);
const finished = computed(() => Boolean(currentNode.value?.ending));
const companion = computed(() =>
  lifeTheatreLine({
    tier: lastTier.value,
    finished: finished.value,
    sceneTitle: activeScene.value?.title,
  }),
);

function persist(): void {
  saveLifeState(state.value);
}

function startScene(scene: LifeScene, resume = false): void {
  activeScene.value = scene;
  lastTier.value = null;
  if (!resume || state.value.session?.sceneId !== scene.id) {
    const first = nodeOf(scene, scene.start);
    state.value = {
      ...state.value,
      session: {
        sceneId: scene.id,
        nodeId: scene.start,
        transcript: first ? [{ who: 'other', speaker: first.speaker, text: first.text }] : [],
        tried: [],
      },
    };
    persist();
  }
  void nextTick(() => listRef.value?.scrollIntoView({ block: 'start' }));
}

function choose(choice: LifeChoice): void {
  const session = state.value.session;
  const scene = activeScene.value;
  if (!session || !scene || finished.value) return;
  lastTier.value = choice.tier;
  const transcript = [
    ...session.transcript,
    { who: 'me' as const, speaker: '我', text: choice.text },
    { who: 'reaction' as const, speaker: currentNode.value?.speaker ?? '对方', text: choice.reaction },
  ];
  if (choice.tier === 'retry') {
    state.value = {
      ...state.value,
      session: { ...session, transcript, tried: [...new Set([...session.tried, choice.text])] },
    };
  } else {
    const nextId = choice.next ?? 'end';
    const nextNode = nodeOf(scene, nextId);
    if (nextNode && !nextNode.ending) {
      transcript.push({ who: 'other', speaker: nextNode.speaker, text: nextNode.text });
    }
    state.value = {
      ...state.value,
      completed: nextNode?.ending
        ? [...new Set([...state.value.completed, scene.id])]
        : state.value.completed,
      session: { sceneId: scene.id, nodeId: nextId, transcript, tried: [] },
    };
  }
  persist();
  void nextTick(() => {
    document.querySelector('.life-choices, .life-ending')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}

function completeTask(id: string): void {
  if (!state.value.tasksDone.includes(id)) {
    state.value = { ...state.value, tasksDone: [...state.value.tasksDone, id] };
    persist();
  }
}

function backToList(): void {
  activeScene.value = null;
  if (finished.value) {
    state.value = { ...state.value, session: null };
    persist();
  }
}

function speak(text: string): void {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = subject.value === 'english' ? 'en-US' : 'zh-CN';
    utter.rate = 0.92;
    synth.speak(utter);
  } catch {
    /* 点读不可用静默降级 */
  }
}
</script>

<template>
  <main class="life-page">
    <header class="life-head">
      <button type="button" class="btn-soft life-back" @click="router.push(`/subjects/${subject}`)">
        ‹ 返回学科
      </button>
      <h1 class="module-large-title">生活小剧场 · {{ subjectName }}</h1>
      <p class="module-subtitle">
        走进生活情景，选一句你想说的话<span v-if="scenes.length"> · 已完成 {{ completedCount }}/{{ scenes.length }} 个情景</span>
      </p>
      <SceneStage v-if="!activeScene" :scene-id="sceneForSubject(subject).id" compact />
    </header>

    <section v-if="!activeScene" aria-label="情景列表">
      <button
        v-if="savedScene"
        type="button"
        class="life-continue"
        @click="startScene(savedScene, true)"
      >
        继续上次的情景：《{{ savedScene.title }}》›
      </button>
      <div v-for="group in scenesByBand" :key="group.band" class="life-band">
        <h2>
          {{ GRADE_BAND_LABELS[group.band] }}
          <span v-if="group.band === myBand" class="life-band-mine">我的学段</span>
        </h2>
        <div class="life-grid">
          <button
            v-for="scene in group.items"
            :key="scene.id"
            type="button"
            class="life-card motion-enter"
            @click="startScene(scene)"
          >
            <span class="life-card-place">{{ scene.place }} <span v-if="scene.festival" class="life-festival-badge">{{ scene.festival.label }}</span></span>
            <span class="life-card-title">{{ scene.title }}</span>
            <span class="life-card-intro">{{ scene.intro }}</span>
            <span class="life-card-goal">
              {{ state.completed.includes(scene.id) ? '✓ 已完成 · 再玩一次' : scene.goal }}
            </span>
          </button>
        </div>
      </div>
    </section>

    <section v-if="!activeScene && tasks.length > 0" class="life-tasks" aria-label="生活任务卡">
      <h2>生活任务卡 <span class="life-tasks-meta">已完成 {{ tasksDoneCount }}/{{ tasks.length }} · 去生活中做一做</span></h2>
      <div class="life-grid">
        <article v-for="task in tasks" :key="task.id" class="life-task-card">
          <span class="life-card-title">
            {{ task.title }}
            <span v-if="task.festival" class="life-festival-badge">{{ task.festival.label }}</span>
            <span v-if="task.family" class="life-family-badge">和大人一起</span>
          </span>
          <span class="life-card-intro">{{ task.task }}</span>
          <span class="life-card-goal">{{ task.tip }}</span>
          <span class="life-task-actions">
            <template v-if="task.options">
              <button
                v-for="opt in task.options"
                :key="opt"
                type="button"
                class="life-task-btn"
                :class="{ done: state.tasksDone.includes(task.id) }"
                @click="completeTask(task.id)"
              >
                {{ opt }}
              </button>
            </template>
            <button
              v-else
              type="button"
              class="life-task-btn"
              :class="{ done: state.tasksDone.includes(task.id) }"
              @click="completeTask(task.id)"
            >
              {{ state.tasksDone.includes(task.id) ? '✓ 已完成' : '我做到了' }}
            </button>
          </span>
        </article>
      </div>
      <p class="life-choices-note">任务只记录完成与否，不拍照、不录音、不定位；亲子任务可选，不强制。</p>
    </section>

    <section v-else-if="activeScene" ref="listRef" class="life-stage" aria-label="情景对话">
      <div class="life-stage-head">
        <div>
          <h2>{{ activeScene.title }}</h2>
          <p>{{ activeScene.place }} · {{ activeScene.intro }}</p>
        </div>
        <span class="life-stage-actions">
          <button
            v-if="subject === 'english'"
            type="button"
            class="btn-soft life-exit"
            :aria-pressed="showAlt"
            @click="showAlt = !showAlt"
          >
            {{ showAlt ? '隐藏对照' : '中文对照' }}
          </button>
          <button type="button" class="btn-soft life-exit" @click="backToList">情景列表</button>
        </span>
      </div>

      <XingyaCompanion
        v-if="math24.settings.sceneCompanionEnabled"
        :mood="companion.mood"
        :line="companion.line"
        :size="56"
      />
      <div class="life-transcript" aria-live="polite">
        <div
          v-for="(line, i) in state.session?.transcript ?? []"
          :key="i"
          class="life-line"
          :class="`is-${line.who}`"
        >
          <span class="life-speaker">{{ line.speaker }}</span>
          <p class="life-bubble">{{ line.text }}</p>
          <button
            type="button"
            class="life-speak"
            :aria-label="`点读：${line.text}`"
            @click="speak(line.text)"
          >
            点读
          </button>
        </div>
      </div>

      <div v-if="!finished && currentNode?.choices" class="life-choices">
        <p class="life-choices-title">轮到你了，你会怎么说？</p>
        <p v-if="showAlt && currentNode.alt" class="life-alt-note">对照：{{ currentNode.alt }}</p>
        <button
          v-for="choice in currentNode.choices"
          :key="choice.text"
          type="button"
          class="life-choice"
          :disabled="state.session?.tried.includes(choice.text)"
          @click="choose(choice)"
        >
          {{ choice.text }}
          <span v-if="showAlt && choice.alt" class="life-choice-alt">{{ choice.alt }}</span>
        </button>
        <p class="life-choices-note">选得不太合适也没关系，可以再选一次，不扣分。</p>
      </div>

      <div v-else-if="finished" class="life-ending">
        <h3>情景完成</h3>
        <p>{{ currentNode?.ending }}</p>
        <p class="life-summary">{{ activeScene.summary }}</p>
        <div class="life-ending-actions">
          <button type="button" class="btn-cosmic btn-gold" @click="startScene(activeScene)">再玩一次</button>
          <button type="button" class="btn-soft" @click="backToList">选其他情景</button>
          <button
            v-if="subject === 'history'"
            type="button"
            class="btn-soft"
            @click="router.push('/subjects/history/map')"
          >
            去历史地图看看
          </button>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.life-page {
  max-width: 880px;
  margin: 0 auto;
  padding: var(--ss-space-4);
  display: grid;
  gap: var(--ss-gap-section);
}
.life-head { display: grid; gap: var(--ss-space-2); }
.life-back, .life-exit { min-height: 44px; justify-self: start; white-space: nowrap; flex: none; }
.life-continue {
  width: 100%;
  min-height: 52px;
  margin-bottom: var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-strong);
  background: var(--surface-selected);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
.life-band { margin-bottom: var(--ss-space-6); }
.life-band h2 {
  font-size: var(--ss-font-size-lg);
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
}
.life-band-mine {
  font-size: var(--ss-font-size-xs);
  color: var(--text-on-bright);
  background: var(--accent-gold);
  border-radius: var(--ss-radius-pill);
  padding: var(--ss-space-hairline) var(--ss-space-2);
}
.life-grid { display: grid; gap: var(--ss-space-3); }
@media (min-width: 640px) { .life-grid { grid-template-columns: 1fr 1fr; } }
.life-card {
  display: grid;
  gap: var(--ss-space-2);
  text-align: left;
  min-height: 44px;
  padding: var(--ss-inset-card-compact);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-soft);
  background: var(--surface-card);
  color: var(--text-primary);
  cursor: pointer;
}
.life-card-place { font-size: var(--ss-font-size-sm); color: var(--accent-cyan); font-weight: var(--ss-weight-bold); }
.life-card-title { font-size: var(--ss-font-size-lg); font-weight: var(--ss-weight-bold); }
.life-card-intro { font-size: var(--ss-font-size-base); line-height: var(--ss-leading-relaxed); color: var(--text-secondary); }
.life-card-goal { font-size: var(--ss-font-size-sm); color: var(--accent-gold); font-weight: var(--ss-weight-semibold); }
.life-stage { display: grid; gap: var(--ss-space-4); }
.life-stage-head {
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: var(--ss-space-3);
}
.life-stage-head h2 { font-size: var(--ss-font-size-2xl); color: var(--text-primary); margin: 0; }
.life-stage-head p { font-size: var(--ss-font-size-base); line-height: var(--ss-leading-relaxed); color: var(--text-secondary); }
.life-transcript { display: grid; gap: var(--ss-space-3); }
.life-line { display: grid; gap: var(--ss-space-1); max-width: 88%; }
.life-line.is-me { justify-self: end; text-align: right; }
.life-speaker { font-size: var(--ss-font-size-sm); color: var(--text-muted); font-weight: var(--ss-weight-semibold); }
.life-bubble {
  margin: 0;
  padding: var(--ss-space-3) var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  background: var(--surface-card);
  border: 1px solid var(--border-soft);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-relaxed);
  text-align: left;
}
.life-line.is-me .life-bubble { background: var(--surface-selected); }
.life-line.is-reaction .life-bubble { background: var(--surface-sunken); }
.life-speak {
  min-height: 44px;
  justify-self: start;
  padding: 0 var(--ss-space-3);
  border: none;
  background: transparent;
  color: var(--text-link);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-semibold);
  cursor: pointer;
}
.life-line.is-me .life-speak { justify-self: end; }
.life-choices { display: grid; gap: var(--ss-space-3); }
.life-choices-title { font-size: var(--ss-font-size-lg); font-weight: var(--ss-weight-bold); color: var(--text-primary); margin: 0; }
.life-choice {
  min-height: 52px;
  padding: var(--ss-space-3) var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-strong);
  background: var(--surface-glass);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-relaxed);
  text-align: left;
  cursor: pointer;
  display: grid;
  gap: var(--ss-space-1);
}
.life-choice:active { transform: scale(0.99); }
.life-choice:disabled { opacity: 0.45; cursor: default; }
.life-choice-alt { font-size: var(--ss-font-size-sm); color: var(--text-secondary); }
.life-choices-note { font-size: var(--ss-font-size-sm); color: var(--text-muted); margin: 0; }
.life-ending {
  display: grid;
  gap: var(--ss-space-3);
  padding: var(--ss-inset-card);
  border-radius: var(--ss-radius-xl);
  background: var(--surface-card);
  border: 1px solid var(--border-soft);
}
.life-ending h3 { margin: 0; font-size: var(--ss-font-size-lg); color: var(--accent-gold); }
.life-ending p { margin: 0; font-size: var(--ss-font-size-base); line-height: var(--ss-leading-relaxed); color: var(--text-primary); }
.life-summary { color: var(--text-secondary); }
.life-ending-actions { display: flex; gap: var(--ss-space-3); flex-wrap: wrap; }
.life-ending-actions button { min-height: 44px; }
.life-stage-actions { display: flex; gap: var(--ss-space-2); flex: none; }
.life-alt-note { font-size: var(--ss-font-size-sm); color: var(--text-secondary); margin: 0; }
.life-tasks h2 { font-size: var(--ss-font-size-lg); color: var(--text-primary); display: flex; flex-wrap: wrap; gap: var(--ss-space-2); align-items: baseline; }
.life-tasks-meta { font-size: var(--ss-font-size-sm); color: var(--text-secondary); font-weight: var(--ss-weight-regular); }
.life-task-card {
  display: grid; gap: var(--ss-space-2);
  padding: var(--ss-inset-card-compact);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-soft);
  background: var(--surface-card);
  color: var(--text-primary);
}
.life-festival-badge {
  font-size: var(--ss-font-size-xs);
  color: var(--text-on-bright);
  background: var(--accent-gold);
  border-radius: var(--ss-radius-pill);
  padding: var(--ss-space-hairline) var(--ss-space-2);
  vertical-align: middle;
}
.life-family-badge {
  font-size: var(--ss-font-size-xs);
  color: var(--text-on-bright);
  background: var(--accent-emerald);
  border-radius: var(--ss-radius-pill);
  padding: var(--ss-space-hairline) var(--ss-space-2);
  vertical-align: middle;
}
.life-task-actions { display: flex; flex-wrap: wrap; gap: var(--ss-space-2); }
.life-task-btn {
  min-height: 44px;
  padding: 0 var(--ss-space-4);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-strong);
  background: var(--surface-glass);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-semibold);
  cursor: pointer;
}
.life-task-btn.done { background: var(--surface-selected); border-color: var(--accent-emerald); }
@media (prefers-reduced-motion: reduce) {
  .life-choice:active { transform: none; }
}
</style>
