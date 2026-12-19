<script setup lang="ts">
import { computed, ref } from 'vue';
import MascotBar from '@/components/common/MascotBar.vue';
import {
  PREDICT_EXPERIMENTS,
  isCorrectPrediction,
  type PredictExperiment,
} from '@/core/science/predictExperiments';

const activeId = ref(PREDICT_EXPERIMENTS[0]!.id);
const choice = ref<number | null>(null);

const experiment = computed<PredictExperiment>(
  () => PREDICT_EXPERIMENTS.find((item) => item.id === activeId.value) ?? PREDICT_EXPERIMENTS[0]!,
);
const revealed = computed(() => choice.value !== null);
const guessedRight = computed(
  () => choice.value !== null && isCorrectPrediction(experiment.value, choice.value),
);

function selectExperiment(id: string): void {
  activeId.value = id;
  choice.value = null;
}

function predict(index: number): void {
  if (choice.value !== null) return;
  choice.value = index;
}

function reset(): void {
  choice.value = null;
}
</script>

<template>
  <section class="glass-panel predict-panel" aria-label="先猜后看变量实验">
    <div class="predict-head">
      <h3 class="predict-title">先猜后看 · 变量实验</h3>
      <div class="predict-tabs" role="tablist" aria-label="选择实验">
        <button
          v-for="item in PREDICT_EXPERIMENTS"
          :key="item.id"
          type="button"
          role="tab"
          class="predict-tab"
          :class="{ active: item.id === activeId }"
          :aria-selected="item.id === activeId"
          @click="selectExperiment(item.id)"
        >
          {{ item.title }}
        </button>
      </div>
    </div>

    <MascotBar
      :mood="!revealed ? 'thinking' : guessedRight ? 'celebrate' : 'encourage'"
      :tag="revealed ? (guessedRight ? '猜对啦' : '好猜想') : '先猜一猜'"
      :text="
        !revealed
          ? experiment.question
          : guessedRight
            ? '猜对啦！看看动画验证你的想法。'
            : '很好的猜想！科学家也是先猜再验证，看看实际会怎样。'
      "
    />

    <div class="predict-options" role="group" aria-label="预测选项">
      <button
        v-for="(option, index) in experiment.options"
        :key="option"
        type="button"
        class="predict-option"
        :class="{
          picked: choice === index,
          correct: revealed && index === experiment.correctIndex,
        }"
        :disabled="revealed"
        @click="predict(index)"
      >
        <span class="predict-letter">{{ 'ABCD'[index] }}</span>
        <span>{{ option }}</span>
      </button>
    </div>

    <div v-if="revealed" class="predict-reveal">
      <svg
        v-if="experiment.scene === 'upright-axis'"
        class="predict-scene"
        viewBox="0 0 320 190"
        role="img"
        aria-label="地轴竖直的地球绕太阳公转，四季不再明显"
      >
        <circle cx="160" cy="95" r="62" class="predict-orbit" />
        <circle cx="160" cy="95" r="20" class="predict-sun" />
        <g class="predict-orbit-spin">
          <g transform="translate(222 95)">
            <g class="predict-earth-upright">
              <circle r="17" class="predict-earth" />
              <path d="M-17 0 A17 17 0 0 0 17 0 Z" class="predict-earth-night" />
              <line x1="0" y1="-24" x2="0" y2="24" class="predict-axis" />
            </g>
          </g>
        </g>
        <text x="160" y="182" text-anchor="middle" class="predict-caption">
          地轴竖直 · 阳光全年直射赤道附近
        </text>
      </svg>
      <svg
        v-else
        class="predict-scene"
        viewBox="0 0 320 190"
        role="img"
        aria-label="地球不自转，一半永远白天一半永远黑夜"
      >
        <circle cx="52" cy="95" r="20" class="predict-sun" />
        <g class="predict-rays">
          <line x1="84" y1="62" x2="150" y2="72" />
          <line x1="88" y1="95" x2="152" y2="95" />
          <line x1="84" y1="128" x2="150" y2="118" />
        </g>
        <circle cx="205" cy="95" r="52" class="predict-earth" />
        <path d="M205 43 A52 52 0 0 1 205 147 Z" class="predict-earth-night" />
        <line x1="205" y1="36" x2="205" y2="154" class="predict-axis" />
        <text x="178" y="182" text-anchor="middle" class="predict-caption">永远白天</text>
        <text x="238" y="182" text-anchor="middle" class="predict-caption">永远黑夜</text>
      </svg>

      <p class="predict-conclusion">{{ experiment.conclusion }}</p>
      <p class="predict-misconception">常见误解：{{ experiment.misconception }}</p>
      <button type="button" class="predict-reset" @click="reset">再猜一次</button>
    </div>
  </section>
</template>

<style scoped>
.predict-panel {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-3);
}
.predict-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
}
.predict-title {
  margin: 0;
  font-size: var(--ss-font-size-lg);
  font-weight: var(--ss-weight-black);
  color: var(--text-primary);
}
.predict-tabs {
  display: flex;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
}
.predict-tab {
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  border: 1.5px solid var(--border-soft);
  background: var(--surface-inset);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-extrabold);
  cursor: pointer;
}
.predict-tab.active {
  border-color: var(--accent-cyan);
  color: var(--text-primary);
  background: color-mix(in srgb, var(--accent-cyan) 18%, transparent);
}
.predict-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--ss-space-2);
}
.predict-option {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  min-height: 52px;
  padding: var(--ss-space-3) var(--ss-space-3);
  text-align: left;
  border-radius: var(--ss-radius-lg);
  border: 2px solid var(--surface-inset-border);
  background: var(--surface-inset);
  color: var(--text-primary);
  font-size: var(--ss-font-size-md);
  font-weight: var(--ss-weight-extrabold);
  cursor: pointer;
}
.predict-option:disabled {
  cursor: default;
  opacity: 0.75;
}
.predict-option.picked {
  border-color: var(--accent-gold);
}
.predict-option.correct {
  border-color: var(--accent-emerald);
  background: color-mix(in srgb, var(--accent-emerald) 22%, transparent);
  opacity: 1;
}
.predict-letter {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: color-mix(in srgb, var(--accent-cyan) 24%, transparent);
  font-family: var(--ss-font-family-number);
  font-weight: var(--ss-weight-black);
}
.predict-reveal {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
  animation: predict-fade 300ms ease-out;
}
.predict-scene {
  width: 100%;
  max-height: 240px;
  border-radius: var(--ss-radius-2xl);
  background: var(--surface-sunken);
  border: 1px solid var(--border-soft);
}
.predict-orbit {
  fill: none;
  stroke: var(--accent-cyan);
  stroke-width: 1.5;
  stroke-dasharray: 5 6;
  opacity: 0.7;
}
.predict-sun {
  fill: var(--accent-gold);
}
.predict-earth {
  fill: var(--accent-cyan);
}
.predict-earth-night {
  fill: var(--bg-deep);
  opacity: 0.82;
}
.predict-axis {
  stroke: var(--accent-gold-bright);
  stroke-width: 2.5;
  stroke-linecap: round;
}
.predict-rays line {
  stroke: var(--accent-gold);
  stroke-width: 3;
  stroke-linecap: round;
  opacity: 0.8;
}
.predict-caption {
  fill: var(--text-secondary);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-bold);
}
.predict-orbit-spin {
  transform-origin: 160px 95px;
  animation: predict-orbit 9s linear infinite;
}
.predict-earth-upright {
  transform-origin: 0 0;
  animation: predict-counter 9s linear infinite;
}
.predict-conclusion {
  margin: 0;
  font-size: var(--ss-font-size-md);
  line-height: var(--ss-leading-relaxed);
  color: var(--text-primary);
}
.predict-misconception {
  margin: 0;
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-relaxed);
  color: var(--text-secondary);
}
.predict-reset {
  align-self: flex-start;
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-4);
  border-radius: var(--ss-radius-pill);
  border: 1.5px solid var(--accent-cyan);
  background: color-mix(in srgb, var(--accent-cyan) 16%, transparent);
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-extrabold);
  cursor: pointer;
}
@keyframes predict-orbit {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
@keyframes predict-counter {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(-360deg);
  }
}
@keyframes predict-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@media (max-width: 640px) {
  .predict-options {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  .predict-orbit-spin,
  .predict-earth-upright,
  .predict-reveal {
    animation: none;
  }
}
</style>
