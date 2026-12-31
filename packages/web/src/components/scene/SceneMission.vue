<script setup lang="ts">
/**
 * 答题场景任务：把「选答案」变成在场景里动手。
 * 化学倒试剂入烧杯（拖拽 + 点选替代）、语文对话舞台、数学点数分组；
 * 其余学科用场景舞台 + 星芽表情反应。任务不改变题干答案，选项始终可点。
 */
import { computed, ref } from 'vue';
import SceneStage from './SceneStage.vue';
import XingyaCompanion from './XingyaCompanion.vue';
import { subjectQuizLine } from '@/core/scene/xingyaStates';
import { useMath24Store } from '@/stores/useMath24Store';
import { sceneForSubject } from '@/core/scene/sceneCatalog';

const props = defineProps<{
  subjectCode: string;
  /** null 未答，true 答对，false 答错（温和提示）。 */
  result: boolean | null;
  /** 语文舞台：已选中的句子，未选为 null。 */
  spokenLine?: string | null;
  /** 长时间未答（卡住）→ 星芽思考态。 */
  stuck?: boolean;
  /** 已打开提示 → 星芽思考态。 */
  hintOpen?: boolean;
  /** 选中的选项原文，表扬落到具体选择。 */
  pickedOption?: string | null;
}>();

const scene = computed(() => sceneForSubject(props.subjectCode));
const math24 = useMath24Store();
const showCompanion = computed(() => math24.settings.sceneCompanionEnabled);

/* 化学：试剂瓶点选/拖拽倒入烧杯 */
const REAGENTS = [
  { id: 'blue', label: '蓝色试剂', varName: '--accent-cyan' },
  { id: 'pink', label: '粉色试剂', varName: '--accent-pink' },
  { id: 'gold', label: '金色试剂', varName: '--accent-gold' },
] as const;
const poured = ref<string[]>([]);
const dragId = ref<string | null>(null);
function pour(id: string): void {
  if (!poured.value.includes(id)) poured.value = [...poured.value, id];
}
function onDrop(): void {
  if (dragId.value) pour(dragId.value);
  dragId.value = null;
}
const liquidVar = computed(() => {
  const last = poured.value[poured.value.length - 1];
  return REAGENTS.find((r) => r.id === last)?.varName ?? '--accent-purple';
});

/* 数学：点星星计数，满 5 个自动圈成一组 */
const litStars = ref<Set<number>>(new Set());
function toggleStar(i: number): void {
  const next = new Set(litStars.value);
  if (next.has(i)) next.delete(i);
  else next.add(i);
  litStars.value = next;
}
const starCount = computed(() => litStars.value.size);

/* 星芽四态 + 具体表扬：动作（倒试剂/点数/选句）与结果共同决定 */
const companion = computed(() =>
  subjectQuizLine({
    subjectCode: props.subjectCode,
    result: props.result,
    stuck: props.stuck,
    hintOpen: props.hintOpen,
    pouredCount: poured.value.length,
    spokenLine: props.spokenLine,
    litStars: starCount.value,
    pickedOption: props.pickedOption,
  }),
);
</script>

<template>
  <div class="scene-mission" :data-mission="subjectCode">
    <!-- 化学实验台 -->
    <div v-if="subjectCode === 'chemistry'" class="mission-lab">
      <div class="mission-reagents" role="group" aria-label="试剂瓶，点选或拖到烧杯">
        <button
          v-for="r in REAGENTS"
          :key="r.id"
          type="button"
          class="reagent-btn"
          :class="{ 'is-poured': poured.includes(r.id) }"
          :style="{ '--reagent': `var(${r.varName})` }"
          draggable="true"
          :aria-label="`把${r.label}倒进烧杯`"
          @click="pour(r.id)"
          @dragstart="dragId = r.id"
        >
          <span class="reagent-bottle" aria-hidden="true"></span>
          {{ r.label }}
        </button>
      </div>
      <div
        class="mission-beaker"
        :class="{ 'is-reacting': poured.length > 0, 'is-celebrate': result === true }"
        :style="{ '--liquid': `var(${liquidVar})` }"
        aria-label="烧杯"
        @dragover.prevent
        @drop.prevent="onDrop"
      >
        <svg viewBox="0 0 80 84" aria-hidden="true">
          <path d="M22 8 h36 l-5 14 v40 a12 12 0 0 1-12 12 h-2 a12 12 0 0 1-12-12 V22z" class="beaker-glass" />
          <path v-if="poured.length" d="M28 48 h24 v14 a10 10 0 0 1-10 10 h-4 a10 10 0 0 1-10-10z" class="beaker-liquid" />
          <g v-if="poured.length" class="beaker-foam">
            <circle cx="36" cy="56" r="3" />
            <circle cx="45" cy="50" r="2.4" />
            <circle cx="40" cy="64" r="2" />
          </g>
        </svg>
        <span class="mission-caption">
          {{ poured.length ? `已倒入 ${poured.length} 种，咕嘟咕嘟反应中` : '点试剂瓶，或拖进烧杯' }}
        </span>
      </div>
      <XingyaCompanion v-if="showCompanion" class="mission-companion" :mood="companion.mood" :line="companion.line" :size="56" />
    </div>

    <!-- 语文对话舞台 -->
    <div v-else-if="subjectCode === 'chinese'" class="mission-dialogue">
      <div class="dialogue-actor">
        <span class="dialogue-avatar is-friend" aria-hidden="true">友</span>
        <p class="dialogue-bubble">你想怎么说？我听着呢。</p>
      </div>
      <div class="dialogue-actor is-me">
        <p class="dialogue-bubble is-mine" role="status">
          {{ spokenLine ?? '选一句你想说的话吧' }}
        </p>
      </div>
      <XingyaCompanion v-if="showCompanion" :mood="companion.mood" :line="companion.line" :size="56" />
    </div>

    <!-- 数学点数分组 -->
    <div v-else-if="subjectCode === 'math'" class="mission-count">
      <div class="count-stars" role="group" aria-label="点星星计数">
        <button
          v-for="i in 10"
          :key="i"
          type="button"
          class="count-star"
          :class="{ 'is-lit': litStars.has(i), 'is-group-end': i % 5 === 0 }"
          :aria-label="`第 ${i} 颗星`"
          :aria-pressed="litStars.has(i)"
          @click="toggleStar(i)"
        >
          ★
        </button>
      </div>
      <span class="mission-caption" role="status">
        点亮了 {{ starCount }} 颗{{ starCount >= 5 ? `，圈成 ${Math.floor(starCount / 5)} 组还剩 ${starCount % 5}` : '，满 5 颗圈成一组' }}
      </span>
      <XingyaCompanion v-if="showCompanion" class="mission-companion" :mood="companion.mood" :line="companion.line" :size="56" />
    </div>

    <!-- 其余学科：场景舞台 + 表情反应 -->
    <SceneStage v-else :scene-id="scene.id" compact :mood="companion.mood" :line="companion.line" :interactive="false" />
  </div>
</template>

<style scoped>
.scene-mission {
  border-radius: var(--ss-radius-lg);
}
.mission-lab,
.mission-count {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ss-space-3);
  padding: var(--ss-space-3) var(--ss-space-4);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-lg);
  background: var(--surface-card);
}
.mission-companion {
  flex-basis: 100%;
}
.mission-reagents {
  display: flex;
  gap: var(--ss-space-2);
}
.reagent-btn {
  min-width: 44px;
  min-height: 64px;
  display: grid;
  justify-items: center;
  gap: var(--ss-space-1);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  border: 1.5px solid var(--reagent);
  background: var(--surface-glass-strong);
  color: var(--text-primary);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-bold);
  cursor: grab;
  transition: transform var(--ss-duration-fast) var(--ss-easing-bounce);
}
.reagent-btn:active { transform: scale(0.94); }
.reagent-btn.is-poured { background: var(--reagent); color: var(--text-on-bright); }
.reagent-bottle {
  width: 18px;
  height: 26px;
  border-radius: 4px 4px 8px 8px;
  background: var(--reagent);
  opacity: 0.9;
}
.mission-beaker {
  display: grid;
  justify-items: center;
  gap: var(--ss-space-1);
  flex: 1;
}
.mission-beaker svg { width: 56px; height: 60px; }
.beaker-glass { fill: var(--surface-glass); stroke: var(--accent-purple); stroke-width: 2.5; stroke-linejoin: round; }
.beaker-liquid { fill: var(--liquid); opacity: 0.85; }
.beaker-foam circle { fill: var(--text-on-brand); opacity: 0.9; }
.mission-beaker.is-reacting .beaker-foam { animation: foam-rise 900ms ease-in-out infinite alternate; }
.mission-beaker.is-celebrate svg { animation: beaker-hop var(--ss-duration-slow) var(--ss-easing-bounce); }
.mission-caption {
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-semibold);
  color: var(--text-secondary);
  text-align: center;
}
.mission-dialogue {
  display: grid;
  gap: var(--ss-space-2);
  padding: var(--ss-space-3) var(--ss-space-4);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-lg);
  background: var(--surface-card);
}
.dialogue-actor {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
}
.dialogue-actor.is-me { justify-content: flex-end; }
.dialogue-avatar {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: var(--ss-radius-pill);
  background: var(--accent-orange);
  color: var(--text-on-bright);
  font-weight: var(--ss-weight-extrabold);
  flex-shrink: 0;
}
.dialogue-bubble {
  margin: 0;
  padding: var(--ss-space-2) var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  background: var(--surface-sunken);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-snug);
}
.dialogue-bubble.is-mine {
  background: var(--accent-orange-soft);
  font-weight: var(--ss-weight-semibold);
}
.count-stars {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-1);
  flex: 1;
}
.count-star {
  width: 44px;
  height: 44px;
  border-radius: var(--ss-radius-pill);
  border: 1.5px solid var(--border-strong);
  background: var(--surface-sunken);
  color: var(--text-muted);
  font-size: var(--ss-font-size-lg);
  cursor: pointer;
  transition: transform var(--ss-duration-fast) var(--ss-easing-bounce);
}
.count-star:active { transform: scale(0.9); }
.count-star.is-lit {
  background: var(--accent-gold);
  border-color: var(--accent-gold);
  color: var(--text-on-bright);
}
.count-star.is-group-end { margin-right: var(--ss-space-3); }
@keyframes foam-rise {
  from { transform: translateY(2px); opacity: 0.7; }
  to { transform: translateY(-3px); opacity: 1; }
}
@keyframes beaker-hop {
  0% { transform: translateY(0); }
  45% { transform: translateY(-6px); }
  100% { transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .mission-beaker.is-reacting .beaker-foam,
  .mission-beaker.is-celebrate svg { animation: none; }
  .reagent-btn, .count-star { transition: none; }
}
body.reduced-motion .mission-beaker.is-reacting .beaker-foam,
body.reduced-motion .mission-beaker.is-celebrate svg { animation: none; }
</style>
