<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { QuizQuestion } from '@starsprout/shared';
import { activeGrade } from '@/core/account/guest';
import { loadSubjectQuizBank } from '@/infrastructure/data/taxonomySource';
import { useRouter } from 'vue-router';
import {
  CIVILIZATIONS,
  DYNASTIES,
  loadLitDynasties,
  saveLitDynasties,
} from '@/core/history/historyMap';
import { CHINA_GEO } from '@/core/history/chinaGeo';
import { WORLD_GEO } from '@/core/history/worldGeo';
import { regionsArea, type GeoDataset } from '@/core/history/geoMap';
import HistoryGeoMap, { type MapPlace } from '@/components/subjects/HistoryGeoMap.vue';
import { useStageNativeFullscreen } from '@/composables/useStageNativeFullscreen';
import chinaTerrain from '@/assets/history/china-terrain.webp';
import worldTerrain from '@/assets/history/world-terrain.webp';

const chinaGeo = CHINA_GEO as unknown as GeoDataset;
const worldGeo = WORLD_GEO as unknown as GeoDataset;
const worldRegions = computed(() => worldGeo.regions[civ.value.id] ?? []);
const WORLD_PLACES: MapPlace[] = [
  { name: '尼罗河', lon: 31.0, lat: 26.5, kind: 'river', story: '尼罗河每年泛滥带来肥沃泥土，古埃及文明在河畔兴起。' },
  { name: '幼发拉底河', lon: 44.0, lat: 33.5, kind: 'river', story: '两河流域的河流灌溉了美索不达米亚平原。' },
  { name: '印度河', lon: 70.0, lat: 28.0, kind: 'river', story: '印度河流域出现摩亨佐达罗等早期城市。' },
  { name: '地中海', lon: 18.0, lat: 36.0, kind: 'river', story: '地中海连接欧亚非，希腊与罗马靠海贸易。' },
  { name: '雅典', lon: 23.7, lat: 38.0, kind: 'city', story: '雅典是古希腊民主政治与哲学的中心。' },
  { name: '罗马', lon: 12.5, lat: 41.9, kind: 'city', story: '罗马从城邦成长为横跨欧亚非的帝国。' },
];
const civPlaces = computed<MapPlace[]>(() => [
  { name: civ.value.center.name, lon: civ.value.center.lon, lat: civ.value.center.lat, kind: 'capital', story: civ.value.story },
  ...WORLD_PLACES,
]);
const chinaRegions = computed(() => chinaGeo.regions[selected.value.id] ?? []);
const compareRegions = computed(() =>
  compare.value ? (chinaGeo.regions[compare.value.id] ?? []) : [],
);
const GEO_PLACES: MapPlace[] = [
  { name: '黄河', lon: 110.5, lat: 37.5, kind: 'river', story: '黄河是中华文明的母亲河，早期王朝多在黄河中下游活动。' },
  { name: '长江', lon: 112.2, lat: 30.6, kind: 'river', story: '长江是中国最长的河流，流经四川、湖北、江苏等地注入东海。' },
  { name: '珠江', lon: 113.3, lat: 23.1, kind: 'river', story: '珠江流经广东，广州是古代海上丝绸之路的重要港口。' },
  { name: '秦岭', lon: 108.0, lat: 33.8, kind: 'mountain', story: '秦岭是中国南北地理分界线的重要一段。' },
  { name: '太行山', lon: 113.6, lat: 37.8, kind: 'mountain', story: '太行山纵贯华北，山路险峻，古代关隘众多。' },
  { name: '昆仑山', lon: 85.0, lat: 36.2, kind: 'mountain', story: '昆仑山横贯西部，被称为“万山之祖”。' },
  { name: '天山', lon: 83.0, lat: 42.5, kind: 'mountain', story: '天山横贯新疆，丝绸之路沿天山南北通行。' },
  { name: '大兴安岭', lon: 122.0, lat: 48.5, kind: 'mountain', story: '大兴安岭是东北地区的重要山脉与森林。' },
  { name: '洛阳', lon: 112.45, lat: 34.62, kind: 'city', story: '洛阳是十三朝古都，位于黄河中游南岸。' },
  { name: '南京', lon: 118.8, lat: 32.06, kind: 'city', story: '南京是六朝古都，位于长江下游。' },
  { name: '成都', lon: 104.07, lat: 30.57, kind: 'city', story: '成都位于四川盆地，三国时是蜀汉都城。' },
  { name: '广州', lon: 113.26, lat: 23.13, kind: 'city', story: '广州是古代海上丝绸之路的起点之一。' },
];
const capitalPlaces = computed<MapPlace[]>(() => [
  {
    name: selected.value.capital.name.split('（')[0]!.split(' / ')[0]!,
    lon: selected.value.capital.lon,
    lat: selected.value.capital.lat,
    kind: 'capital',
    story: `${selected.value.name}都城：${selected.value.capital.name}`,
  },
  ...GEO_PLACES,
]);
const picked = ref<MapPlace | null>(null);
const pickedRegion = ref('');
const showModern = ref(true);
const playing = ref(false);
let playTimer: ReturnType<typeof setInterval> | null = null;
function stopPlay() {
  playing.value = false;
  if (playTimer) clearInterval(playTimer);
  playTimer = null;
}
function togglePlay() {
  if (playing.value) { stopPlay(); return; }
  playing.value = true;
  playTimer = setInterval(() => {
    const i = DYNASTIES.findIndex((d) => d.id === selectedId.value);
    select(DYNASTIES[(i + 1) % DYNASTIES.length]!.id);
  }, 2600);
}
onBeforeUnmount(stopPlay);

const router = useRouter();
const selectedId = ref(DYNASTIES[2]!.id);
const lit = ref<string[]>(loadLitDynasties());

const selected = computed(
  () => DYNASTIES.find((d) => d.id === selectedId.value) ?? DYNASTIES[0]!,
);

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

/* 全屏查看：原生 Fullscreen API 优先，不支持/被拒绝时沉浸式覆盖层兜底
   （iOS Safari 无元素全屏）。舞台含模式页签、时间轴与地图卡，组件不重挂，
   退出后缩放/拖动位置原样保留。 */
const stageRef = ref<HTMLElement | null>(null);
const isFullscreen = ref(false);
useStageNativeFullscreen({
  fullscreen: () => isFullscreen.value,
  setFullscreen: (next) => { isFullscreen.value = next; },
  getTarget: () => stageRef.value,
  fallbackOnReject: true,
});
function onFullscreenKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && isFullscreen.value) isFullscreen.value = false;
}
watch(isFullscreen, (next) => {
  document.body.style.overflow = next ? 'hidden' : '';
});
onMounted(() => document.addEventListener('keydown', onFullscreenKeydown));
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onFullscreenKeydown);
  document.body.style.overflow = '';
});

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
  const a = regionsArea(chinaRegions.value);
  const b = regionsArea(compareRegions.value);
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

    <div ref="stageRef" class="hm-stage" :class="{ 'is-fullscreen': isFullscreen }">
    <div class="hm-mode" role="tablist" aria-label="地图范围">
      <button type="button" role="tab" class="hm-chip" :class="{ active: mode === 'china' }" :aria-selected="mode === 'china'" @click="mode = 'china'">中国朝代</button>
      <button type="button" role="tab" class="hm-chip" :class="{ active: mode === 'world' }" :aria-selected="mode === 'world'" @click="mode = 'world'">世界文明</button>
      <button
        type="button"
        class="btn-soft hm-fullscreen-btn"
        :aria-pressed="isFullscreen"
        :aria-label="isFullscreen ? '退出全屏 (Esc)' : '全屏查看历史地图'"
        @click="isFullscreen = !isFullscreen"
      >{{ isFullscreen ? '退出全屏' : '全屏查看' }}</button>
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
      <p v-if="picked" class="hm-picked" aria-live="polite">
        <strong>{{ picked.name }}</strong>：{{ picked.story }}
        <button type="button" class="hm-picked-close" aria-label="关闭地点卡" @click="picked = null">×</button>
      </p>
      <div class="hm-card">
        <HistoryGeoMap
          :dataset="worldGeo"
          :terrain-src="worldTerrain"
          :regions="worldRegions"
          :places="civPlaces"
          interactive
          :show-modern="false"
          @pick-place="(place) => { picked = place; }"
          @pick-region="(label) => { pickedRegion = label; }"
          :label="`${civ.name}区域地图`"
        />
        <p class="hm-note">
          文明区域为教学简化示意，不作为精确边界。单指拖动、双指缩放查看。
          底图 Made with Natural Earth（公有领域），疆域数据 Cliopatria（CC BY 4.0）筛选简化。
        </p>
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

    <div class="hm-map-tools">
      <button type="button" class="btn-soft hm-tool" :aria-pressed="playing" @click="togglePlay">
        {{ playing ? '暂停巡游' : '播放朝代巡游' }}
      </button>
      <button type="button" class="btn-soft hm-tool" :aria-pressed="showModern" @click="showModern = !showModern">
        {{ showModern ? '隐藏现代参照' : '显示现代参照' }}
      </button>
      <span class="hm-hint">单指拖动 · 双指缩放 · 双击放大 · 点地点看故事</span>
    </div>
    <p v-if="picked" class="hm-picked" aria-live="polite">
      <strong>{{ picked.name }}</strong>：{{ picked.story }}
      <button type="button" class="hm-picked-close" aria-label="关闭地点卡" @click="picked = null">×</button>
    </p>
    <p v-else-if="pickedRegion" class="hm-picked" aria-live="polite">
      你点的是<strong>{{ pickedRegion }}</strong>的疆域范围。
      <button type="button" class="hm-picked-close" aria-label="关闭地点卡" @click="pickedRegion = ''">×</button>
    </p>
    <div class="hm-card">
      <HistoryGeoMap
        :dataset="chinaGeo"
        :terrain-src="chinaTerrain"
        :regions="chinaRegions"
        :compare-regions="compareRegions"
        :places="capitalPlaces"
        interactive
        :show-modern="showModern"
        @pick-place="(place) => { picked = place; pickedRegion = ''; }"
        @pick-region="(label) => { pickedRegion = label; picked = null; }"
        :label="`${selected.name}疆域地图：${selected.extent}`"
      />
      <p class="hm-note">
        疆域为教学简化示意，不作为精确边界（{{ selected.mapYear }}）；虚线为现代中国轮廓参照。
        底图 Made with Natural Earth（公有领域），疆域数据 Cliopatria（CC BY 4.0，Seshat
        Global History Databank）筛选简化。
      </p>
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
    </div>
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
  line-height: var(--ss-leading-snug);
  margin: var(--ss-space-3) 0 0;
}
/* 详情卡统一垂直节奏：区块间距只走 flex gap，不靠浏览器默认外边距叠加
   （默认 margin 曾让标题/大事/答题间距参差，CTA 更是紧贴最后一个选项） */
.hm-detail {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-4);
}
.hm-detail h2 {
  font-size: var(--ss-font-size-xl);
  color: var(--text-primary);
  margin: 0;
}
.hm-years {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: 400;
}
.hm-story {
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-relaxed);
  margin: 0;
}
.hm-facts {
  margin: 0;
  display: grid;
  gap: var(--ss-space-2);
}
.hm-facts div {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--ss-gap-inline);
  align-items: baseline;
}
.hm-facts dt {
  color: var(--accent-gold);
  font-weight: var(--ss-weight-bold);
  line-height: var(--ss-leading-relaxed);
}
.hm-facts dd {
  margin: 0;
  color: var(--text-secondary);
  line-height: var(--ss-leading-relaxed);
}
.hm-detail h3 {
  color: var(--text-primary);
  font-size: var(--ss-font-size-lg);
  margin: 0;
}
.hm-events {
  color: var(--text-secondary);
  line-height: var(--ss-leading-snug);
  margin: 0;
  padding-left: var(--ss-space-5);
  display: grid;
  gap: var(--ss-space-2);
}
.hm-quiz {
  min-height: 48px;
  width: 100%;
  /* 与答题区拉开一档：flex gap 16 + 8 = 24px，不再紧贴选项 */
  margin-top: var(--ss-space-2);
}
.hm-mode {
  display: flex;
  align-items: center;
  gap: var(--ss-gap-inline);
}
.hm-fullscreen-btn {
  margin-left: auto;
  min-height: 44px;
  flex: 0 0 auto;
}
.hm-stage {
  display: flex;
  flex-direction: column;
  gap: var(--ss-gap-section);
  min-width: 0;
}
/* 全屏舞台：原生全屏与沉浸兜底共用同一覆盖层样式，内部可滚动看详情/答题 */
.hm-stage.is-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 95;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--bg-page);
  padding:
    calc(var(--ss-space-3) + env(safe-area-inset-top, 0px))
    calc(var(--ss-space-4) + env(safe-area-inset-right, 0px))
    calc(var(--ss-space-4) + env(safe-area-inset-bottom, 0px))
    calc(var(--ss-space-4) + env(safe-area-inset-left, 0px));
  box-sizing: border-box;
}
.hm-stage.is-fullscreen > * {
  flex: 0 0 auto;
}
.hm-stage.is-fullscreen .hm-mode {
  position: sticky;
  top: 0;
  z-index: 5;
  background: var(--bg-page);
  padding: var(--ss-space-2) 0;
}
.hm-stage.is-fullscreen .hm-hint {
  display: none;
}
.hm-stage.is-fullscreen :deep(.history-map-canvas) {
  height: calc(100dvh - 320px);
  min-height: 320px;
}
@media (orientation: landscape) and (max-height: 500px) {
  .hm-stage.is-fullscreen {
    gap: var(--ss-space-2);
  }
  .hm-stage.is-fullscreen .hm-compare-bar,
  .hm-stage.is-fullscreen .hm-map-tools {
    display: none;
  }
  .hm-stage.is-fullscreen :deep(.history-map-canvas) {
    height: calc(100dvh - 190px);
    min-height: 0;
  }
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
  line-height: var(--ss-leading-snug);
  margin: 0;
}
.hm-quiz-box {
  /* 答题是独立语义区块：分隔线 + 上内距，与大事区拉开（gap 16 + 8 = 24px） */
  margin-top: var(--ss-space-2);
  padding-top: var(--ss-space-4);
  border-top: 1px solid var(--border-soft);
  display: grid;
  gap: var(--ss-space-3);
}
.hm-quiz-prompt {
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-relaxed);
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
  line-height: var(--ss-leading-relaxed);
  margin: 0;
}
.hm-quiz-next { min-height: 44px; }
.hm-map-tools { display: flex; align-items: center; gap: var(--ss-gap-inline); flex-wrap: wrap; }
.hm-tool { min-height: 44px; }
.hm-hint { color: var(--text-muted); font-size: var(--ss-font-size-sm); }
.hm-picked {
  margin: 0; padding: var(--ss-space-3) var(--ss-space-4);
  border-radius: var(--ss-radius-md); background: var(--surface-selected);
  color: var(--text-primary); line-height: var(--ss-leading-relaxed); position: relative;
}
.hm-picked-close {
  min-width: 44px; min-height: 44px; border: 0; background: transparent;
  color: var(--text-secondary); font-size: var(--ss-font-size-lg); cursor: pointer;
}
@keyframes hm-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .hm-regions { animation-duration: 150ms; }
}
</style>
