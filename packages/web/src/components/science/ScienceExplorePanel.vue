<script setup lang="ts">
import { computed } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import StarMascot from '@/components/common/StarMascot.vue';
import {
  EXPLORE_TARGETS,
  GUIDED_ROUTES,
  localDateKey,
  SCIENCE_BADGES,
  type ScienceModuleId,
} from '@/core/science/exploreProgress';
import { useScienceExploreStore } from '@/stores/useScienceExploreStore';

const props = defineProps<{ module: ScienceModuleId }>();
const emit = defineEmits<{ select: [targetId: string] }>();

const explore = useScienceExploreStore();
const route = computed(() => GUIDED_ROUTES[props.module]);
const targets = computed(() => EXPLORE_TARGETS[props.module]);
const exploredSet = computed(() => new Set(explore.state.explored[props.module]));
const stationIndex = computed(() => explore.state.routeIndex[props.module]);
const station = computed(() => route.value.stations[stationIndex.value]!);
const routeDone = computed(() => explore.state.routeDone[props.module]);
const showGuide = computed(() => !explore.state.guideSeen[props.module]);
const allLit = computed(() => exploredSet.value.size >= targets.value.length);
const stationTarget = computed(() => targets.value.find((t) => t.id === station.value.targetId));
const stampedToday = computed(() => explore.state.stamps.includes(localDateKey()));
const recentStamps = computed(() => explore.state.stamps.slice(-7).reverse());
const unlockedBadges = computed(() => new Set(explore.state.badges));

const GUIDE_TEXT: Record<ScienceModuleId, string> = {
  earth: '拖动地球看看昼夜，点城市按钮换个地方观察，再跟着下面的路线去旅行！',
  world: '拖动地球仪，点发光地标飞过去看看，或者跟着下面的探险路线一站一站走！',
  cosmos: '拖动画面转动太阳系，点一颗行星停下来慢慢看，或者跟着巡游路线出发！',
};

function goStation(index: number): void {
  const last = route.value.stations.length - 1;
  const clamped = Math.min(Math.max(0, index), last);
  explore.setRoute(props.module, clamped, false);
  emit('select', route.value.stations[clamped]!.targetId);
}

function nextStation(): void {
  if (stationIndex.value >= route.value.stations.length - 1) {
    explore.setRoute(props.module, stationIndex.value, true);
    return;
  }
  goStation(stationIndex.value + 1);
}

function restartRoute(): void {
  goStation(0);
}

function startFromGuide(): void {
  explore.seeGuide(props.module);
  goStation(stationIndex.value);
}

function rollDice(): void {
  emit('select', explore.randomTarget(props.module));
}
</script>

<template>
  <section class="glass-panel explore-panel" :data-testid="`explore-panel-${module}`">
    <div v-if="showGuide" class="explore-guide" data-testid="explore-guide">
      <div class="explore-guide-row">
        <StarMascot mood="welcome" :size="48" label="星宝领航员欢迎你" />
        <p class="explore-guide-text">{{ GUIDE_TEXT[module] }}</p>
      </div>
      <div class="explore-actions">
        <button type="button" class="explore-btn explore-btn-primary" data-testid="guide-start" @click="startFromGuide">
          跟着路线走
        </button>
        <button type="button" class="explore-btn" data-testid="guide-dismiss" @click="explore.seeGuide(module)">
          我自己逛逛
        </button>
      </div>
    </div>

    <div class="explore-route">
      <div class="explore-route-head">
        <h3 class="explore-title">
          <ControlIconSvg name="map-pin" :size="16" /> {{ route.title }}
        </h3>
        <span class="explore-progress-label">
          图鉴点亮 {{ exploredSet.size }}/{{ targets.length }}
        </span>
      </div>
      <p class="explore-intro">{{ route.intro }}</p>
      <div class="explore-dots" aria-hidden="true">
        <span
          v-for="(s, i) in route.stations"
          :key="s.targetId"
          class="explore-dot"
          :class="{ active: i === stationIndex, done: exploredSet.has(s.targetId) }"
        />
      </div>
      <p class="explore-station" data-testid="route-station">
        <strong>{{ station.title }}</strong>
        <span>{{ station.story }}</span>
        <span v-if="stationTarget" class="explore-trait" :style="{ '--target-color': stationTarget.color }">
          {{ stationTarget.name }} · {{ stationTarget.trait }}
        </span>
      </p>
      <p v-if="routeDone" class="explore-done explore-done-row" data-testid="route-done">
        <StarMascot mood="celebrate" :size="40" label="星宝领航员为你庆祝" />
        <span>路线走完啦，你已经是小小探险家了！</span>
      </p>
      <div class="explore-actions">
        <button
          type="button"
          class="explore-btn"
          data-testid="route-prev"
          :disabled="stationIndex === 0"
          @click="goStation(stationIndex - 1)"
        >
          上一站
        </button>
        <button type="button" class="explore-btn" data-testid="route-go" @click="goStation(stationIndex)">
          去这一站
        </button>
        <button
          v-if="!routeDone"
          type="button"
          class="explore-btn explore-btn-primary"
          data-testid="route-next"
          @click="nextStation"
        >
          {{ stationIndex >= route.stations.length - 1 ? '完成路线' : '下一站' }}
        </button>
        <button v-else type="button" class="explore-btn explore-btn-primary" data-testid="route-restart" @click="restartRoute">
          再走一次
        </button>
        <button type="button" class="explore-btn" data-testid="explore-dice" @click="rollDice">
          🎲 随机发现
        </button>
      </div>
      <p v-if="allLit" class="explore-done">图鉴全部点亮，太厉害啦！骰子会带你重访任意一处。</p>
    </div>

    <div class="explore-atlas" data-testid="explore-atlas">
      <button
        v-for="t in targets"
        :key="t.id"
        type="button"
        class="explore-tile"
        :class="{ lit: exploredSet.has(t.id) }"
        :style="{ '--target-color': t.color }"
        :data-target="t.id"
        @click="emit('select', t.id)"
      >
        <span class="explore-tile-icon" aria-hidden="true">
          {{ exploredSet.has(t.id) ? '✦' : '?' }}
        </span>
        <span class="explore-tile-name">{{ exploredSet.has(t.id) ? t.name : '未探索' }}</span>
        <span class="explore-tile-hint">{{ exploredSet.has(t.id) ? t.trait : '点一点揭晓' }}</span>
      </button>
    </div>

    <div class="explore-stamps" data-testid="explore-stamps">
      <div class="explore-stamps-head">
        <span class="explore-stamps-title">
          <ControlIconSvg name="trophy" :size="15" /> 每日发现盖章
        </span>
        <span class="explore-stamps-status" data-testid="stamp-status">
          {{ stampedToday ? '今天的章盖好啦 ✓' : '今天还没盖章，探索或答题就能盖' }}
          · 已集 {{ explore.state.stamps.length }} 枚
        </span>
      </div>
      <div v-if="recentStamps.length" class="explore-stamp-row">
        <span v-for="d in recentStamps" :key="d" class="explore-stamp-chip">{{ d.slice(5) }}</span>
      </div>
      <div class="explore-badges" data-testid="explore-badges">
        <span
          v-for="b in SCIENCE_BADGES"
          :key="b.id"
          class="explore-badge"
          :class="{ unlocked: unlockedBadges.has(b.id) }"
          :title="b.desc"
          :data-badge="b.id"
        >
          <ControlIconSvg :name="b.icon" :size="14" />
          {{ unlockedBadges.has(b.id) ? b.name : '未解锁' }}
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.explore-panel {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-3);
}

.explore-guide {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
  padding: var(--ss-space-3);
  border-radius: var(--ss-radius-lg);
  background: var(--accent-cyan-soft);
  border: 1px solid var(--border-glow);
}

.explore-guide-text,
.explore-intro,
.explore-station {
  margin: 0;
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-relaxed);
  color: var(--text-secondary);
}

.explore-route {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
}

.explore-route-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
}

.explore-title {
  margin: 0;
  font-size: var(--ss-font-size-lg);
  font-weight: 900;
  color: var(--text-primary);
}

.explore-progress-label {
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  color: var(--accent-gold-bright);
}

.explore-dots {
  display: flex;
  gap: var(--ss-space-2);
}

.explore-dot {
  width: 22px;
  height: 8px;
  border-radius: var(--ss-radius-pill);
  background: var(--border-faint);
}

.explore-dot.done {
  background: var(--accent-emerald);
}

.explore-dot.active {
  background: var(--accent-gold);
}

.explore-station {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-hairline);
}

.explore-station strong {
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
}

.explore-done {
  margin: 0;
  font-size: var(--ss-font-size-sm);
  font-weight: 800;
  color: var(--accent-emerald-bright);
}

.explore-actions {
  display: flex;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
}

.explore-btn {
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-4);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-glow);
  background: var(--bg-mid);
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  font-weight: 800;
  cursor: pointer;
}

.explore-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

.explore-btn-primary {
  background: var(--accent-gold);
  border-color: var(--accent-gold);
  color: var(--text-on-accent);
}

.explore-atlas {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: var(--ss-space-2);
}

.explore-tile {
  min-height: 72px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--ss-space-hairline);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-faint);
  background: var(--bg-mid);
  color: var(--text-muted);
  text-align: left;
  cursor: pointer;
}

.explore-tile.lit {
  border-color: var(--target-color);
  color: var(--text-primary);
  background: color-mix(in srgb, var(--target-color) 14%, var(--bg-mid));
}

.explore-tile-icon {
  font-size: var(--ss-font-size-lg);
  font-weight: 900;
  color: color-mix(in srgb, var(--target-color) 55%, var(--text-primary));
}

.explore-tile:not(.lit) .explore-tile-icon {
  color: var(--text-muted);
}

.explore-tile-name {
  font-size: var(--ss-font-size-sm);
  font-weight: 900;
}

.explore-tile-hint {
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-snug);
  color: var(--text-muted);
}

.explore-guide-row,
.explore-done-row {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
}

.explore-trait {
  align-self: flex-start;
  padding: var(--ss-space-hairline) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--target-color);
  color: var(--text-primary);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  background: color-mix(in srgb, var(--target-color) 16%, var(--bg-mid));
}

.explore-stamps {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
}

.explore-stamps-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
}

.explore-stamps-title {
  font-size: var(--ss-font-size-base);
  font-weight: 900;
  color: var(--text-primary);
}

.explore-stamps-status {
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  color: var(--accent-gold-bright);
}

.explore-stamp-row,
.explore-badges {
  display: flex;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
}

.explore-stamp-chip {
  min-height: 32px;
  display: inline-flex;
  align-items: center;
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  border: 1px dashed var(--accent-gold);
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
  transform: rotate(-2deg);
}

.explore-badge {
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  padding: var(--ss-space-1) var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-faint);
  color: var(--text-muted);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
}

.explore-badge.unlocked {
  border-color: var(--accent-gold);
  color: var(--accent-gold-bright);
  background: var(--accent-gold-soft);
}

/* 移动端底部探索 sheet 固定占屏，面板末尾留出可滚动净空不被遮挡。 */
@media (max-width: 640px) {
  .explore-panel {
    margin-bottom: calc(min(48dvh, 350px) + var(--ss-space-6)); /* visual-tokens-allow: 移动端探索面板高度避让 */
  }
}

@media (prefers-reduced-motion: reduce) {
  .explore-btn,
  .explore-tile {
    transition: none;
  }
}
</style>
