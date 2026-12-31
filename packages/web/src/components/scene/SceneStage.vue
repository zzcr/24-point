<script setup lang="ts">
/**
 * 统一场景舞台：场景背景（原创 SVG）+ 道具层（可点）+ 星芽角色 + 任务条。
 * 学科详情、生活小剧场、答题舞台、小游戏共用，让学习与游戏在同一个世界。
 * 场景只做氛围与轻交互，不遮操作区；减弱动效时静态呈现。
 */
import { computed, ref } from 'vue';
import StarMascot from '@/components/common/StarMascot.vue';
import { sceneById, type SceneId, type SceneProp } from '@/core/scene/sceneCatalog';
import type { XingyaMood } from '@/core/scene/xingyaStates';
import { useMath24Store } from '@/stores/useMath24Store';

const props = withDefaults(
  defineProps<{
    sceneId: SceneId;
    /** 任务条文案，缺省用场景自带任务。 */
    task?: string;
    mood?: XingyaMood | 'welcome';
    /** 星芽台词（具体表扬/鼓励），道具反应时被反应文案覆盖。 */
    line?: string;
    /** 紧凑档：答题/游戏页用，高度更矮。 */
    compact?: boolean;
    /** 是否显示可点道具（专注对局可关）。 */
    interactive?: boolean;
    /** 窄条档：游戏局内用，只留场景名+任务+星芽。 */
    slim?: boolean;
  }>(),
  { task: undefined, mood: 'idle', line: undefined, compact: false, interactive: true, slim: false },
);

const emit = defineEmits<{ (e: 'prop-tap', prop: SceneProp): void }>();

const math24 = useMath24Store();
const scene = computed(() => sceneById(props.sceneId));
const showCompanion = computed(() => math24.settings.sceneCompanionEnabled);
const reaction = ref<string | null>(null);
const activePropId = ref<string | null>(null);
let reactionTimer: ReturnType<typeof setTimeout> | null = null;

function tapProp(prop: SceneProp): void {
  activePropId.value = prop.id;
  reaction.value = prop.reaction;
  emit('prop-tap', prop);
  if (reactionTimer) clearTimeout(reactionTimer);
  reactionTimer = setTimeout(() => {
    reaction.value = null;
    activePropId.value = null;
  }, 2600);
}
</script>

<template>
  <div
    class="scene-stage motion-enter"
    :class="{ 'is-compact': compact, 'is-slim': slim }"
    :style="{ '--scene-accent': `var(${scene.accentVar})` }"
    :data-scene="scene.id"
    role="group"
    :aria-label="`${scene.name}场景`"
  >
    <svg class="scene-art" viewBox="0 0 360 150" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <!-- 星空底 -->
      <circle cx="28" cy="22" r="1.8" class="scene-star" />
      <circle cx="86" cy="14" r="1.3" class="scene-star" />
      <circle cx="150" cy="26" r="1.6" class="scene-star" />
      <circle cx="228" cy="16" r="1.3" class="scene-star" />
      <circle cx="300" cy="30" r="1.8" class="scene-star" />
      <circle cx="332" cy="14" r="1.2" class="scene-star" />
      <path d="M322 34a13 13 0 1 0 8 22 16 16 0 0 1-8-22z" class="scene-moon" />
      <!-- 远山与地面 -->
      <path d="M0 108 L64 66 L118 100 L176 58 L238 98 L292 70 L360 104 L360 150 L0 150 Z" class="scene-hills-far" />
      <path d="M0 128 Q90 110 180 124 T360 122 L360 150 L0 150 Z" class="scene-ground" />

      <!-- 数学星轨站 -->
      <g v-if="scene.id === 'math-orbit'">
        <ellipse cx="180" cy="74" rx="128" ry="34" class="scene-line" />
        <ellipse cx="180" cy="74" rx="84" ry="22" class="scene-line is-soft" />
        <circle cx="180" cy="74" r="17" class="scene-orb" />
        <circle cx="180" cy="74" r="17" class="scene-orb-ring" />
        <circle cx="70" cy="58" r="9" class="scene-orb is-alt" />
        <circle cx="282" cy="92" r="7" class="scene-orb is-alt2" />
        <path d="M292 116 l14-22 6 10-8 14z" class="scene-prop-fill" />
      </g>
      <!-- 语文书房 -->
      <g v-else-if="scene.id === 'chinese-study'">
        <rect x="56" y="52" width="86" height="66" rx="4" class="scene-prop-fill" />
        <rect x="64" y="60" width="10" height="24" class="scene-book-a" />
        <rect x="78" y="58" width="10" height="26" class="scene-book-b" />
        <rect x="92" y="62" width="10" height="22" class="scene-book-c" />
        <rect x="64" y="92" width="70" height="4" class="scene-line-solid" />
        <rect x="66" y="100" width="10" height="14" class="scene-book-b" />
        <rect x="80" y="98" width="10" height="16" class="scene-book-a" />
        <path d="M252 118 v-34 M232 84 h40 l-7-20 h-26z" class="scene-lamp" />
        <circle cx="252" cy="76" r="16" class="scene-glow" />
        <rect x="168" y="44" width="34" height="58" rx="3" class="scene-scroll" />
        <path d="M176 56 h18 M176 68 h18 M176 80 h12" class="scene-line" />
      </g>
      <!-- 英语小镇 -->
      <g v-else-if="scene.id === 'english-town'">
        <path d="M52 118 V78 l30-22 30 22 v40z" class="scene-prop-fill" />
        <path d="M46 80 l36-28 36 28" class="scene-roof" />
        <rect x="74" y="92" width="16" height="26" class="scene-door" />
        <rect x="58" y="84" width="11" height="11" class="scene-window" />
        <rect x="96" y="84" width="11" height="11" class="scene-window" />
        <path d="M196 118 V88 l24-18 24 18 v30z" class="scene-prop-fill is-alt" />
        <path d="M190 90 l30-24 30 24" class="scene-roof" />
        <rect x="274" y="92" width="52" height="20" rx="6" class="scene-bus" />
        <circle cx="288" cy="114" r="6" class="scene-wheel" />
        <circle cx="312" cy="114" r="6" class="scene-wheel" />
        <rect x="280" y="96" width="10" height="8" class="scene-window" />
        <rect x="294" y="96" width="10" height="8" class="scene-window" />
      </g>
      <!-- 地理山川 -->
      <g v-else-if="scene.id === 'geography-mountains'">
        <path d="M40 120 L110 44 L180 120z" class="scene-mountain" />
        <path d="M92 66 L110 44 L128 66 L116 60 L108 68 L100 60z" class="scene-snow" />
        <path d="M150 120 L214 58 L278 120z" class="scene-mountain is-alt" />
        <path d="M198 76 L214 58 L230 76 L219 70 L212 77 L205 70z" class="scene-snow" />
        <path d="M170 120 q14 10 4 18 q-8 7 6 12" class="scene-river scene-flow" />
        <circle cx="306" cy="96" r="17" class="scene-compass" />
        <path d="M306 84 l5 12-5 12-5-12z" class="scene-needle" />
      </g>
      <!-- 历史城楼 -->
      <g v-else-if="scene.id === 'history-gate'">
        <rect x="86" y="78" width="188" height="42" class="scene-wall" />
        <path d="M86 78 h16 v-9 h16 v9 h16 v-9 h16 v9 h60 v-9 h16 v9 h16 v-9 h16 v9 h16" class="scene-wall-top" />
        <rect x="132" y="44" width="96" height="30" class="scene-prop-fill" />
        <path d="M120 46 L180 24 L240 46z" class="scene-roof" />
        <path d="M156 120 v-24 a24 18 0 0 1 48 0 v24z" class="scene-door" />
        <circle cx="112" cy="92" r="8" class="scene-lantern" />
        <circle cx="248" cy="92" r="8" class="scene-lantern" />
        <path d="M180 24 v-14 M180 10 l20 5-20 5z" class="scene-flag" />
      </g>
      <!-- 化学实验室 -->
      <g v-else-if="scene.id === 'chemistry-lab'">
        <path d="M84 58 h44 l-6 14 v34 a10 10 0 0 1-10 10 h-12 a10 10 0 0 1-10-10 V72z" class="scene-glass" />
        <path d="M92 92 h28 v14 a8 8 0 0 1-8 8 h-12 a8 8 0 0 1-8-8z" class="scene-liquid" />
        <circle cx="102" cy="100" r="3" class="scene-foam" />
        <circle cx="112" cy="94" r="2.2" class="scene-foam is-b" />
        <path d="M176 52 h16 v22 l14 34 a8 8 0 0 1-8 12 h-28 a8 8 0 0 1-8-12 l14-34z" class="scene-glass" />
        <path d="M168 96 h32 l6 14 a6 6 0 0 1-6 8 h-32 a6 6 0 0 1-6-8z" class="scene-liquid is-alt" />
        <circle cx="182" cy="104" r="2.6" class="scene-foam" />
        <path d="M262 120 h36 l-6-14 h-24z" class="scene-prop-fill" />
        <path d="M280 106 q-8-14 0-24 q8 10 0 24z" class="scene-flame scene-flicker" />
        <path d="M52 122 h256" class="scene-line-solid" />
      </g>
      <!-- 生物森林 -->
      <g v-else-if="scene.id === 'biology-forest'">
        <path d="M96 120 v-34" class="scene-trunk" />
        <circle cx="96" cy="62" r="30" class="scene-canopy scene-sway" />
        <circle cx="72" cy="78" r="19" class="scene-canopy is-alt" />
        <circle cx="120" cy="78" r="19" class="scene-canopy is-alt" />
        <path d="M238 120 v-26" class="scene-trunk" />
        <circle cx="238" cy="76" r="23" class="scene-canopy scene-sway" />
        <path d="M168 118 a16 12 0 0 1 32 0z" class="scene-mushroom" />
        <rect x="178" y="118" width="12" height="8" class="scene-stem" />
        <circle cx="178" cy="110" r="2.4" class="scene-snow" />
        <circle cx="190" cy="112" r="1.8" class="scene-snow" />
        <path d="M292 62 q-14-12-20 0 q12 8 20 0 q8 8 20 0 q-6-12-20 0z" class="scene-butterfly scene-bob" />
      </g>
      <!-- 宇宙空间站 -->
      <g v-else-if="scene.id === 'cosmos'">
        <circle cx="104" cy="76" r="30" class="scene-orb" />
        <ellipse cx="104" cy="84" rx="52" ry="12" class="scene-line" />
        <circle cx="94" cy="66" r="6" class="scene-crater" />
        <circle cx="116" cy="84" r="4" class="scene-crater" />
        <path d="M252 108 q4-40 26-58 q10 28-4 58z" class="scene-rocket" />
        <circle cx="270" cy="76" r="6" class="scene-window" />
        <path d="M252 108 l-14 12 16 2z M274 108 l14 12-16 2z" class="scene-fin" />
        <path d="M262 112 q2 16-4 24 q10-6 8-24z" class="scene-flame scene-flicker" />
      </g>
      <!-- 星芽广场 -->
      <g v-else>
        <circle cx="112" cy="72" r="42" class="scene-line" />
        <circle cx="112" cy="72" r="6" class="scene-orb" />
        <path d="M112 30 v84 M70 72 h84 M82 42 l60 60 M142 42 l-60 60" class="scene-line is-soft" />
        <circle cx="112" cy="30" r="6" class="scene-cabin" />
        <circle cx="154" cy="72" r="6" class="scene-cabin is-alt" />
        <circle cx="112" cy="114" r="6" class="scene-cabin is-alt2" />
        <circle cx="70" cy="72" r="6" class="scene-cabin" />
        <path d="M96 122 l16-44 16 44" class="scene-line" />
        <path d="M216 120 v-30 h64 v30 M210 90 l38-20 38 20" class="scene-stall" />
        <circle cx="312" cy="52" r="14" class="scene-balloon scene-bob" />
        <path d="M312 66 q-4 14 2 24" class="scene-line" />
      </g>
    </svg>

    <div class="scene-taskbar">
      <span class="scene-name">{{ scene.name }}</span>
      <span class="scene-task">{{ task ?? scene.task }}</span>
    </div>

    <div v-if="interactive" class="scene-props" role="group" aria-label="点一点场景里的道具">
      <button
        v-for="prop in scene.props"
        :key="prop.id"
        type="button"
        class="scene-prop-btn"
        :class="{ 'is-active': activePropId === prop.id }"
        :aria-label="`点一点${prop.label}`"
        @click="tapProp(prop)"
      >
        {{ prop.label }}
      </button>
    </div>

    <div v-if="showCompanion" class="scene-companion" :class="{ 'is-reacting': reaction }" :data-xingya-mood="reaction ? 'celebrate' : mood">
      <StarMascot :mood="reaction ? 'celebrate' : mood" :size="slim ? 40 : compact ? 52 : 60" label="星芽" />
      <p v-if="reaction || line" class="scene-bubble" role="status">{{ reaction ?? line }}</p>
    </div>
  </div>
</template>

<style scoped>
.scene-stage {
  position: relative;
  overflow: hidden;
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-soft);
  background: linear-gradient(180deg, var(--surface-sunken), var(--surface-card));
  min-height: 192px;
}
.scene-stage.is-compact {
  min-height: 118px;
}
.scene-stage.is-slim {
  min-height: 72px;
}
.scene-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.scene-star { fill: var(--accent-gold); opacity: 0.85; }
.scene-moon { fill: var(--accent-gold); opacity: 0.9; }
.scene-hills-far { fill: var(--scene-accent); opacity: 0.16; }
.scene-ground { fill: var(--scene-accent); opacity: 0.24; }
.scene-line { fill: none; stroke: var(--scene-accent); stroke-width: 2; opacity: 0.75; }
.scene-line.is-soft { opacity: 0.4; }
.scene-line-solid { fill: var(--border-strong); stroke: var(--border-strong); stroke-width: 3; stroke-linecap: round; }
.scene-orb { fill: var(--scene-accent); opacity: 0.9; }
.scene-orb.is-alt { fill: var(--accent-gold); }
.scene-orb.is-alt2 { fill: var(--accent-pink); }
.scene-orb-ring { fill: none; stroke: var(--accent-gold); stroke-width: 2; opacity: 0.7; }
.scene-prop-fill { fill: var(--surface-glass-strong); stroke: var(--scene-accent); stroke-width: 2; }
.scene-prop-fill.is-alt { opacity: 0.85; }
.scene-book-a { fill: var(--accent-orange); }
.scene-book-b { fill: var(--accent-cyan); }
.scene-book-c { fill: var(--accent-emerald); }
.scene-lamp { fill: none; stroke: var(--accent-gold); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.scene-glow { fill: var(--accent-gold); opacity: 0.28; }
.scene-scroll { fill: var(--surface-card); stroke: var(--accent-orange); stroke-width: 2; }
.scene-roof { fill: none; stroke: var(--scene-accent); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.scene-door { fill: var(--surface-sunken); stroke: var(--scene-accent); stroke-width: 2; }
.scene-window { fill: var(--accent-gold); opacity: 0.95; }
.scene-bus { fill: var(--accent-pink); opacity: 0.9; }
.scene-wheel { fill: var(--text-primary); }
.scene-mountain { fill: var(--accent-emerald); opacity: 0.55; }
.scene-mountain.is-alt { opacity: 0.4; }
.scene-snow { fill: var(--text-on-brand); }
.scene-river { fill: none; stroke: var(--accent-cyan); stroke-width: 5; stroke-linecap: round; opacity: 0.8; }
.scene-compass { fill: var(--surface-card); stroke: var(--accent-gold); stroke-width: 2.5; }
.scene-needle { fill: var(--accent-danger); }
.scene-wall { fill: var(--accent-orange); opacity: 0.5; }
.scene-wall-top { fill: none; stroke: var(--accent-orange); stroke-width: 4; }
.scene-lantern { fill: var(--accent-danger); opacity: 0.9; }
.scene-flag { fill: var(--accent-gold); stroke: var(--accent-gold); stroke-width: 2; }
.scene-glass { fill: var(--surface-glass); stroke: var(--scene-accent); stroke-width: 2.5; stroke-linejoin: round; }
.scene-liquid { fill: var(--accent-cyan); opacity: 0.85; }
.scene-liquid.is-alt { fill: var(--accent-pink); }
.scene-foam { fill: var(--text-on-brand); opacity: 0.9; }
.scene-flame { fill: var(--accent-orange); }
.scene-trunk { stroke: var(--accent-orange); stroke-width: 7; stroke-linecap: round; }
.scene-canopy { fill: var(--accent-emerald); opacity: 0.75; }
.scene-canopy.is-alt { opacity: 0.55; }
.scene-mushroom { fill: var(--accent-danger); opacity: 0.9; }
.scene-stem { fill: var(--surface-card); }
.scene-butterfly { fill: var(--accent-pink); opacity: 0.9; }
.scene-crater { fill: var(--surface-sunken); opacity: 0.5; }
.scene-rocket { fill: var(--surface-card); stroke: var(--accent-cyan); stroke-width: 2.5; }
.scene-fin { fill: var(--accent-danger); opacity: 0.9; }
.scene-cabin { fill: var(--accent-gold); }
.scene-cabin.is-alt { fill: var(--accent-pink); }
.scene-cabin.is-alt2 { fill: var(--accent-cyan); }
.scene-stall { fill: var(--surface-glass-strong); stroke: var(--scene-accent); stroke-width: 2.5; stroke-linejoin: round; }
.scene-balloon { fill: var(--accent-pink); opacity: 0.9; }

.scene-taskbar {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ss-space-2) var(--ss-space-3);
  padding: var(--ss-space-3) var(--ss-space-4) 0;
}
.scene-name {
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-extrabold);
  color: var(--text-on-bright);
  background: var(--scene-accent);
  border-radius: var(--ss-radius-pill);
  padding: var(--ss-space-1) var(--ss-space-3);
}
.scene-task {
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-semibold);
  color: var(--text-primary);
  text-shadow: 0 1px 0 var(--surface-card);
}
.scene-props {
  position: absolute;
  left: var(--ss-space-3);
  bottom: var(--ss-space-3);
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-2);
  max-width: calc(100% - 84px);
}
.scene-prop-btn {
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  border: 1.5px solid var(--scene-accent);
  background: var(--surface-glass-strong);
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
  transition: transform var(--ss-duration-fast) var(--ss-easing-bounce);
}
.scene-prop-btn:active { transform: scale(0.94); }
.scene-prop-btn.is-active {
  background: var(--scene-accent);
  color: var(--text-on-bright);
}
.scene-companion {
  position: absolute;
  right: var(--ss-space-3);
  bottom: var(--ss-space-3);
  display: flex;
  align-items: flex-end;
  gap: var(--ss-space-2);
  pointer-events: none;
}
.scene-companion.is-reacting :deep(.star-mascot) {
  animation: scene-hop var(--ss-duration-slow) var(--ss-easing-bounce);
}
.scene-bubble {
  position: absolute;
  right: calc(100% + var(--ss-space-2));
  bottom: var(--ss-space-1);
  width: max-content;
  max-width: 200px;
  margin: 0;
  padding: var(--ss-space-2) var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  background: var(--surface-overlay);
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-semibold);
  line-height: var(--ss-leading-snug);
  box-shadow: var(--ss-shadow-pop);
  animation: scene-pop var(--ss-duration-base) var(--ss-easing-bounce);
}
@keyframes scene-hop {
  0% { transform: translateY(0); }
  45% { transform: translateY(-8px); }
  100% { transform: translateY(0); }
}
@keyframes scene-pop {
  from { opacity: 0; transform: translateY(6px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .scene-companion.is-reacting :deep(.star-mascot),
  .scene-bubble { animation: scene-fade 150ms ease; }
  .scene-prop-btn { transition: none; }
}
body.reduced-motion .scene-companion.is-reacting :deep(.star-mascot),
body.reduced-motion .scene-bubble { animation: scene-fade 150ms ease; }
@keyframes scene-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* 三级动画规范：入场 / 选择 / 完成，全站场景页共用（随场景 chunk 懒加载） */
:global(.motion-enter) { animation: motion-rise var(--ss-duration-slow) var(--ss-easing-out) both; }
:global(.motion-select) { animation: motion-pop var(--ss-duration-base) var(--ss-easing-bounce) both; }
:global(.motion-complete) { animation: motion-celebrate 520ms var(--ss-easing-bounce) both; }
@keyframes motion-rise {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes motion-pop {
  0% { transform: scale(0.96); }
  60% { transform: scale(1.03); }
  100% { transform: scale(1); }
}
@keyframes motion-celebrate {
  0% { transform: translateY(0) scale(1); }
  35% { transform: translateY(-8px) scale(1.04); }
  70% { transform: translateY(2px) scale(0.99); }
  100% { transform: translateY(0) scale(1); }
}
/* 场景微动效：只走 transform/opacity，表达状态与生机 */
.scene-star { animation: scene-twinkle 2.6s ease-in-out infinite alternate; }
.scene-flow { stroke-dasharray: 7 6; animation: scene-flow 1.6s linear infinite; }
.scene-sway { transform-origin: center; transform-box: fill-box; animation: scene-sway 3.4s ease-in-out infinite alternate; }
.scene-flicker { transform-origin: bottom center; transform-box: fill-box; animation: scene-flicker 700ms ease-in-out infinite alternate; }
.scene-bob { animation: scene-bob 2.8s ease-in-out infinite alternate; }
.scene-companion :deep(.star-mascot) { animation: scene-bob 3.2s ease-in-out infinite alternate; }
@keyframes scene-twinkle { from { opacity: 0.35; } to { opacity: 1; } }
@keyframes scene-flow { to { stroke-dashoffset: -13; } }
@keyframes scene-sway { from { transform: rotate(-1.6deg); } to { transform: rotate(1.6deg); } }
@keyframes scene-flicker { from { transform: scaleY(0.9); opacity: 0.85; } to { transform: scaleY(1.08); opacity: 1; } }
@keyframes scene-bob { from { transform: translateY(0); } to { transform: translateY(-4px); } }
@media (prefers-reduced-motion: reduce) {
  .scene-star, .scene-flow, .scene-sway, .scene-flicker, .scene-bob,
  .scene-companion :deep(.star-mascot) { animation: none; }
  :global(.motion-enter), :global(.motion-select), :global(.motion-complete) { animation: scene-fade 150ms ease both; }
}
body.reduced-motion .scene-star, body.reduced-motion .scene-flow, body.reduced-motion .scene-sway,
body.reduced-motion .scene-flicker, body.reduced-motion .scene-bob,
body.reduced-motion .scene-companion :deep(.star-mascot) { animation: none; }
</style>
