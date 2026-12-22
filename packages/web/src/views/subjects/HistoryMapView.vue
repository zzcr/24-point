<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import type { QuizQuestion } from '@starsprout/shared';
import { activeGrade } from '@/core/account/guest';
import { loadSubjectQuizBank } from '@/infrastructure/data/taxonomySource';
import { useRouter } from 'vue-router';
import {
  CHINA_BASE_LAND,
  CIVILIZATIONS,
  DYNASTIES,
  WORLD_BASE_LAND,
  MODERN_REFERENCE,
  dynastyArea,
  loadLitDynasties,
  saveLitDynasties,
} from '@/core/history/historyMap';

const router = useRouter();
const selectedId = ref(DYNASTIES[2]!.id);
const lit = ref<string[]>(loadLitDynasties());

const selected = computed(
  () => DYNASTIES.find((d) => d.id === selectedId.value) ?? DYNASTIES[0]!,
);

function centroid(points: string): { x: number; y: number } {
  const pts = points.trim().split(/\s+/).map((p) => p.split(',').map(Number));
  return {
    x: pts.reduce((a, p) => a + (p[0] ?? 0), 0) / pts.length,
    y: pts.reduce((a, p) => a + (p[1] ?? 0), 0) / pts.length,
  };
}

function lightUp(id: string) {
  if (!lit.value.includes(id)) {
    lit.value = [...lit.value, id];
    saveLitDynasties(lit.value);
  }
}

function select(id: string) {
  selectedId.value = id;
  lightUp(id);
}

/* 年级分层：低段故事模式，中高段大事，初中对比与四至 */
const mode = ref<'china' | 'world'>('china');
const civId = ref(CIVILIZATIONS[0]!.id);
const civ = computed(
  () => CIVILIZATIONS.find((c) => c.id === civId.value) ?? CIVILIZATIONS[0]!,
);

const grade = activeGrade();
const isLow = grade <= 2;
const isJunior = grade >= 7;

/* 双朝代对比 */
const compareId = ref<string | null>(null);
const compare = computed(
  () => DYNASTIES.find((d) => d.id === compareId.value) ?? null,
);
const compareVerdict = computed(() => {
  if (!compare.value) return '';
  const a = dynastyArea(selected.value);
  const b = dynastyArea(compare.value);
  if (Math.abs(a - b) / Math.max(a, b) < 0.08) return '两个朝代的疆域大小差不多。';
  const bigger = a > b ? selected.value.name : compare.value.name;
  return `${bigger}的疆域示意范围更大。`;
});

/* 答题闭环：按朝代关键词从历史题库抽题，答对点亮 */
const bank = ref<readonly QuizQuestion[]>([]);
const quizIndex = ref(0);
const answered = ref<number | null>(null);
const quizPool = computed(() => {
  const kw = selected.value.quizKeywords;
  const matched = bank.value.filter((q) =>
    kw.some((k) => q.prompt.includes(k) || q.explanation.includes(k)),
  );
  return matched.length > 0 ? matched : bank.value;
});
const quiz = computed<QuizQuestion | null>(
  () => quizPool.value[quizIndex.value % Math.max(quizPool.value.length, 1)] ?? null,
);
watch(selectedId, () => {
  quizIndex.value = 0;
  answered.value = null;
});
onMounted(async () => {
  try {
    bank.value = await loadSubjectQuizBank('history');
  } catch {
    bank.value = [];
  }
});
function answer(i: number) {
  if (answered.value !== null || !quiz.value) return;
  answered.value = i;
  if (i === quiz.value.correctIndex) lightUp(selected.value.id);
}
function nextQuiz() {
  quizIndex.value += 1;
  answered.value = null;
}
</script>

<template>
  <section class="history-map">
    <header class="hm-head">
      <button type="button" class="btn-soft hm-back" @click="router.push('/subjects/history')">
        ← 返回历史学科
      </button>
      <h1>历史地图 · 朝代疆域</h1>
      <p>点一点时间轴，看每个朝代的疆域、都城和大事。已点亮 {{ lit.length }}/{{ DYNASTIES.length }} 个朝代</p>
    </header>

    <div class="hm-mode" role="tablist" aria-label="地图范围">
      <button type="button" role="tab" class="hm-chip" :class="{ active: mode === 'china' }" :aria-selected="mode === 'china'" @click="mode = 'china'">中国朝代</button>
      <button type="button" role="tab" class="hm-chip" :class="{ active: mode === 'world' }" :aria-selected="mode === 'world'" @click="mode = 'world'">世界文明</button>
    </div>

    <template v-if="mode === 'world'">
      <nav class="hm-timeline" aria-label="古代文明">
        <button
          v-for="c in CIVILIZATIONS"
          :key="c.id"
          type="button"
          class="hm-chip"
          :class="{ active: c.id === civId }"
          :aria-pressed="c.id === civId"
          @click="civId = c.id"
        >{{ c.name }}</button>
      </nav>
      <div class="hm-card">
        <svg class="hm-svg" viewBox="0 0 100 60" role="img" :aria-label="`${civ.name}区域示意图`">
          <polygon v-for="(land, i) in WORLD_BASE_LAND" :key="i" class="hm-land" :points="land" />
          <g :key="civ.id" class="hm-regions">
            <polygon v-for="r in civ.regions" :key="r.label" class="hm-region" :class="`tone-${r.tone}`" :points="r.points">
              <title>{{ r.label }}</title>
            </polygon>
          </g>
          <text :x="civ.center.x" :y="civ.center.y" class="hm-star">★</text>
        </svg>
        <p class="hm-note">文明区域为教学简化示意，不作为精确边界；底图为自绘简化轮廓。</p>
      </div>
      <article class="hm-card hm-detail" aria-live="polite">
        <h2>{{ civ.name }} <span v-if="!isLow" class="hm-years">{{ civ.years }}</span></h2>
        <p class="hm-story">{{ civ.story }}</p>
        <dl class="hm-facts"><div><dt>中心</dt><dd>{{ civ.center.name }}</dd></div></dl>
        <template v-if="!isLow">
          <h3>三件大事</h3>
          <ul class="hm-events"><li v-for="e in civ.events" :key="e">{{ e }}</li></ul>
        </template>
      </article>
    </template>

    <template v-else>
    <nav class="hm-timeline" aria-label="朝代时间轴">
      <button
        v-for="d in DYNASTIES"
        :key="d.id"
        type="button"
        class="hm-chip"
        :class="{ active: d.id === selectedId, lit: lit.includes(d.id) }"
        :aria-pressed="d.id === selectedId"
        @click="select(d.id)"
      >
        {{ d.name }}
      </button>
    </nav>

    <div v-if="!isLow" class="hm-compare-bar">
      <button
        type="button"
        class="btn-soft hm-compare-toggle"
        :aria-pressed="compare !== null"
        @click="compareId = compare ? null : (DYNASTIES.find((d) => d.id !== selectedId)?.id ?? null)"
      >
        {{ compare ? '关闭对比' : '双朝代对比' }}
      </button>
      <template v-if="compare">
        <span class="hm-legend"><i class="hm-dot dot-main"></i>{{ selected.name }}</span>
        <span class="hm-legend"><i class="hm-dot dot-compare"></i>{{ compare.name }}</span>
      </template>
    </div>
    <nav v-if="compare" class="hm-timeline" aria-label="选择对比朝代">
      <button
        v-for="d in DYNASTIES.filter((x) => x.id !== selectedId)"
        :key="d.id"
        type="button"
        class="hm-chip"
        :class="{ active: d.id === compareId }"
        :aria-pressed="d.id === compareId"
        @click="compareId = d.id"
      >
        {{ d.name }}
      </button>
    </nav>
    <p v-if="compare" class="hm-verdict" aria-live="polite">{{ compareVerdict }}</p>

    <div class="hm-card">
      <svg
        class="hm-svg"
        viewBox="0 0 100 72"
        role="img"
        :aria-label="`${selected.name}疆域示意图：${selected.extent}`"
      >
        <polygon class="hm-land" :points="CHINA_BASE_LAND" />
        <polygon class="hm-reference" :points="MODERN_REFERENCE" />
        <g :key="selected.id" class="hm-regions">
          <template v-for="r in selected.regions" :key="r.label">
            <polygon class="hm-region" :class="`tone-${r.tone}`" :points="r.points">
              <title>{{ r.label }}</title>
            </polygon>
            <text
              v-if="selected.regions.length > 1"
              class="hm-region-label"
              :x="centroid(r.points).x"
              :y="centroid(r.points).y"
            >{{ r.label }}</text>
          </template>
        </g>
        <g v-if="compare" class="hm-compare">
          <polygon
            v-for="r in compare.regions"
            :key="r.label"
            class="hm-compare-region"
            :points="r.points"
          />
        </g>
        <g class="hm-capital">
          <text :x="selected.capital.x" :y="selected.capital.y" class="hm-star">★</text>
        </g>
      </svg>
      <p class="hm-note">疆域为教学简化示意，不作为精确边界；虚线为现代中国大致轮廓参照。</p>
    </div>

    <article class="hm-card hm-detail" aria-live="polite">
      <h2>{{ selected.name }} <span v-if="!isLow" class="hm-years">{{ selected.years }}</span></h2>
      <p class="hm-story">{{ selected.story }}</p>
      <dl class="hm-facts">
        <div><dt>都城</dt><dd>{{ selected.capital.name }}</dd></div>
        <div><dt>疆域</dt><dd>{{ selected.extent }}</dd></div>
      </dl>
      <template v-if="!isLow">
      <h3>三件大事</h3>
      <ul class="hm-events">
        <li v-for="e in selected.events" :key="e">{{ e }}</li>
      </ul>
      </template>
      <p v-if="isJunior" class="hm-junior">初中进阶：用双朝代对比观察疆域涨缩与对峙格局，再答题点亮。</p>
      <div v-if="quiz" class="hm-quiz-box">
        <h3>答一题，点亮{{ selected.name }}</h3>
        <p class="hm-quiz-prompt">{{ quiz.prompt }}</p>
        <div class="hm-quiz-options">
          <button
            v-for="(opt, i) in quiz.options"
            :key="opt"
            type="button"
            class="hm-quiz-option"
            :class="{
              correct: answered !== null && i === quiz.correctIndex,
              wrong: answered === i && i !== quiz.correctIndex,
            }"
            :disabled="answered !== null"
            @click="answer(i)"
          >
            {{ opt }}
          </button>
        </div>
        <p v-if="answered !== null" class="hm-quiz-feedback" aria-live="polite">
          {{ answered === quiz.correctIndex ? '答对啦，已点亮！' : '再想想，看看解析。' }}{{ quiz.explanation }}
        </p>
        <button v-if="answered !== null" type="button" class="btn-soft hm-quiz-next" @click="nextQuiz">
          换一题
        </button>
      </div>
      <button type="button" class="btn-cosmic btn-gold hm-quiz" @click="router.push('/subjects/history')">
        去历史学科答更多题
      </button>
    </article>
    </template>
  </section>
</template>

<style scoped>
.history-map {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  max-width: 880px;
  margin: 0 auto;
  padding: var(--ss-space-4);
  display: flex;
  flex-direction: column;
  gap: var(--ss-gap-section);
}
.hm-head h1 {
  font-size: var(--ss-font-size-2xl);
  color: var(--text-primary);
  margin: var(--ss-space-3) 0 var(--ss-space-2);
}
.hm-head p {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-base);
  margin: 0;
}
.hm-back {
  min-height: 44px;
}
.hm-timeline {
  max-width: 100%;
  min-width: 0;
  display: flex;
  gap: var(--ss-gap-inline);
  overflow-x: auto;
  padding-bottom: var(--ss-space-2);
  scrollbar-width: none;
}
.hm-chip {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 0 var(--ss-space-4);
  border-radius: 999px;
  border: 1px solid var(--surface-chip-border);
  background: var(--surface-chip);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  cursor: pointer;
}
.hm-chip.lit {
  border-color: var(--accent-gold);
}
.hm-chip.active {
  background: var(--accent-gold-soft);
  border-color: var(--accent-gold);
  font-weight: 700;
}
.hm-card {
  min-width: 0;
  box-sizing: border-box;
  background: var(--surface-card);
  border: 1px solid var(--surface-chip-border);
  border-radius: var(--ss-radius-lg);
  padding: var(--ss-inset-card);
}
.hm-svg {
  width: 100%;
  height: auto;
  display: block;
}
.hm-land {
  fill: var(--surface-hover);
  stroke: var(--border-soft);
  stroke-width: 0.4;
}
.hm-reference {
  fill: none;
  stroke: var(--text-muted);
  stroke-width: 0.35;
  stroke-dasharray: 1.6 1.2;
  opacity: 0.7;
}
.hm-regions {
  animation: hm-fade 300ms ease;
}
.hm-region {
  stroke: var(--surface-card);
  stroke-width: 0.5;
  opacity: 0.88;
}
.tone-main { fill: var(--accent-gold); }
.tone-rival { fill: var(--accent-cyan); }
.tone-ally { fill: var(--accent-emerald); }
.tone-far { fill: var(--accent-purple); }
.hm-region-label {
  fill: var(--text-on-accent);
  font-size: 3.4px; /* visual-tokens-allow: SVG viewBox 坐标单位，非 CSS 字号 */
  font-weight: 700;
  text-anchor: middle;
  dominant-baseline: central;
  pointer-events: none;
}
.hm-star {
  fill: var(--text-primary);
  font-size: 5px; /* visual-tokens-allow: SVG viewBox 坐标单位，非 CSS 字号 */
  text-anchor: middle;
  dominant-baseline: central;
}
.hm-note {
  color: var(--text-muted);
  font-size: var(--ss-font-size-sm);
  margin: var(--ss-space-2) 0 0;
}
.hm-detail h2 {
  font-size: var(--ss-font-size-xl);
  color: var(--text-primary);
  margin: 0 0 var(--ss-space-2);
}
.hm-years {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: 400;
}
.hm-story {
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  line-height: 1.6;
}
.hm-facts div {
  display: flex;
  gap: var(--ss-gap-inline);
  margin-top: var(--ss-space-2);
}
.hm-facts dt {
  flex: 0 0 auto;
  color: var(--accent-gold);
  font-weight: 700;
}
.hm-facts dd {
  margin: 0;
  color: var(--text-secondary);
  line-height: 1.6;
}
.hm-detail h3 {
  color: var(--text-primary);
  font-size: var(--ss-font-size-lg);
}
.hm-events {
  color: var(--text-secondary);
  line-height: 1.8;
  padding-left: var(--ss-space-5);
}
.hm-quiz {
  min-height: 48px;
  width: 100%;
}
.hm-mode {
  display: flex;
  gap: var(--ss-gap-inline);
}
.hm-compare-bar {
  display: flex;
  align-items: center;
  gap: var(--ss-gap-inline);
  flex-wrap: wrap;
}
.hm-compare-toggle { min-height: 44px; }
.hm-legend {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
}
.hm-dot {
  width: 12px;
  height: 12px;
  border-radius: var(--ss-radius-pill);
  display: inline-block;
}
.dot-main { background: var(--accent-gold); }
.dot-compare { background: var(--accent-cyan); }
.hm-verdict {
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  margin: 0;
}
.hm-compare-region {
  fill: var(--accent-cyan);
  fill-opacity: 0.45;
  stroke: var(--accent-cyan);
  stroke-width: 0.6;
  stroke-dasharray: 2 1.2;
}
.hm-junior {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
}
.hm-quiz-box {
  margin-top: var(--ss-space-4);
  display: grid;
  gap: var(--ss-space-3);
}
.hm-quiz-prompt {
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  line-height: 1.6;
  margin: 0;
}
.hm-quiz-options {
  display: grid;
  gap: var(--ss-space-2);
}
.hm-quiz-option {
  min-height: 48px;
  text-align: left;
  padding: var(--ss-space-2) var(--ss-space-4);
  border-radius: var(--ss-radius-md);
  border: 1px solid var(--surface-chip-border);
  background: var(--surface-chip);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  cursor: pointer;
}
.hm-quiz-option.correct {
  border-color: var(--accent-emerald);
  background: var(--accent-emerald-soft);
}
.hm-quiz-option.wrong {
  border-color: var(--accent-orange);
  background: var(--accent-orange-soft);
}
.hm-quiz-feedback {
  color: var(--text-secondary);
  line-height: 1.6;
  margin: 0;
}
.hm-quiz-next { min-height: 44px; }
@keyframes hm-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .hm-regions { animation-duration: 150ms; }
}
</style>
