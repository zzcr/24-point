<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  CHINA_BASE_LAND,
  DYNASTIES,
  MODERN_REFERENCE,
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

function select(id: string) {
  selectedId.value = id;
  if (!lit.value.includes(id)) {
    lit.value = [...lit.value, id];
    saveLitDynasties(lit.value);
  }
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
        <g class="hm-capital">
          <text :x="selected.capital.x" :y="selected.capital.y" class="hm-star">★</text>
        </g>
      </svg>
      <p class="hm-note">疆域为教学简化示意，不作为精确边界；虚线为现代中国大致轮廓参照。</p>
    </div>

    <article class="hm-card hm-detail" aria-live="polite">
      <h2>{{ selected.name }} <span class="hm-years">{{ selected.years }}</span></h2>
      <p class="hm-story">{{ selected.story }}</p>
      <dl class="hm-facts">
        <div><dt>都城</dt><dd>{{ selected.capital.name }}</dd></div>
        <div><dt>疆域</dt><dd>{{ selected.extent }}</dd></div>
      </dl>
      <h3>三件大事</h3>
      <ul class="hm-events">
        <li v-for="e in selected.events" :key="e">{{ e }}</li>
      </ul>
      <button type="button" class="btn-cosmic btn-gold hm-quiz" @click="router.push('/subjects/history')">
        去答历史题，点亮{{ selected.name }}
      </button>
    </article>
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
  fill: var(--surface-sunken);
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
@keyframes hm-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .hm-regions { animation-duration: 150ms; }
}
</style>
