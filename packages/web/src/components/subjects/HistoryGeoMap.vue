<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  clampView,
  datasetCenterLat,
  hitRegion,
  project,
  regionAnchor,
  worldSize,
  type GeoDataset,
  type GeoRegion,
  type GeoRing,
  type MapView,
} from '@/core/history/geoMap';

export interface MapPlace {
  name: string;
  lon: number;
  lat: number;
  kind: 'capital' | 'river' | 'mountain' | 'city';
  story?: string;
}

const props = withDefaults(
  defineProps<{
    dataset: GeoDataset;
    terrainSrc: string;
    regions: readonly GeoRegion[];
    compareRegions?: readonly GeoRegion[];
    places?: readonly MapPlace[];
    showModern?: boolean;
    interactive?: boolean;
    label: string;
  }>(),
  { compareRegions: () => [], places: () => [], showModern: true, interactive: false },
);

const emit = defineEmits<{
  (e: 'pick-region', label: string): void;
  (e: 'pick-place', place: MapPlace): void;
}>();

const wrapRef = ref<HTMLElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const view = ref<MapView>({ scale: 1, tx: 0, ty: 0 });
let terrain: HTMLImageElement | null = null;
let raf = 0;
let resizeObs: ResizeObserver | null = null;
let fadeStart = 0;
let prevRegions: readonly GeoRegion[] = [];

function cssVar(name: string): string {
  const el = wrapRef.value;
  if (!el) return '#888';
  return getComputedStyle(el).getPropertyValue(name).trim() || '#888';
}

function toneColor(tone: GeoRegion['tone']): string {
  return cssVar(
    tone === 'main' ? '--accent-gold' : tone === 'rival' ? '--accent-cyan'
    : tone === 'ally' ? '--accent-emerald' : '--accent-purple',
  );
}

interface Transform { k: number; ox: number; oy: number; centerLat: number; w: number; h: number }

function transform(): Transform | null {
  const canvas = canvasRef.value;
  if (!canvas || canvas.clientWidth === 0) return null;
  const ds = props.dataset;
  const centerLat = datasetCenterLat(ds);
  const size = worldSize(ds);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const fit = Math.min(w / size.w, h / size.h);
  const k = fit * view.value.scale;
  const ox = w / 2 - (size.x0 + size.w / 2) * k + view.value.tx * fit;
  const oy = h / 2 - (size.y0 + size.h / 2) * k + view.value.ty * fit;
  return { k, ox, oy, centerLat, w, h };
}

function toScreen(t: Transform, lon: number, lat: number): [number, number] {
  const [x, y] = project(lon, lat, t.centerLat);
  return [x * t.k + t.ox, y * t.k + t.oy];
}

function toLonLat(t: Transform, sx: number, sy: number): [number, number] {
  const x = (sx - t.ox) / t.k;
  const y = (sy - t.oy) / t.k;
  return [x / Math.cos((t.centerLat * Math.PI) / 180), -y];
}

function pathRing(ctx: CanvasRenderingContext2D, t: Transform, ring: GeoRing, close = true) {
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const [sx, sy] = toScreen(t, ring[i * 2]! / 100, ring[i * 2 + 1]! / 100);
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  if (close) ctx.closePath();
}

function drawRegions(
  ctx: CanvasRenderingContext2D, t: Transform,
  regions: readonly GeoRegion[], alpha: number, dashed = false,
) {
  for (const region of regions) {
    ctx.beginPath();
    for (const ring of region.rings) pathRing(ctx, t, ring);
    ctx.globalAlpha = alpha * (dashed ? 0.28 : 0.42);
    ctx.fillStyle = dashed ? cssVar('--accent-cyan') : toneColor(region.tone);
    ctx.fill('evenodd');
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = dashed ? cssVar('--accent-cyan') : toneColor(region.tone);
    ctx.lineWidth = dashed ? 1.6 : 1.8;
    ctx.setLineDash(dashed ? [6, 4] : []);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  const canvas = canvasRef.value;
  const t = transform();
  if (!canvas || !t) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.round(t.w * dpr);
  const H = Math.round(t.h * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // 海洋
  const grad = ctx.createLinearGradient(0, 0, 0, t.h);
  grad.addColorStop(0, '#7fb2d9'); // visual-tokens-allow: 地图海洋自然色，非 UI chrome
  grad.addColorStop(1, '#4a7fb5'); // visual-tokens-allow: 地图海洋自然色，非 UI chrome
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, t.w, t.h);
  // 地形晕渲底图（Natural Earth 公有领域裁剪）
  if (terrain && terrain.complete && terrain.naturalWidth > 0) {
    const [x0, y0] = toScreen(t, props.dataset.box[0], props.dataset.box[3]);
    const [x1, y1] = toScreen(t, props.dataset.box[2], props.dataset.box[1]);
    ctx.drawImage(terrain, x0, y0, x1 - x0, y1 - y0);
  } else {
    ctx.beginPath();
    for (const ring of props.dataset.land) pathRing(ctx, t, ring);
    ctx.fillStyle = '#cfe0b8'; // visual-tokens-allow: 地图陆地自然色
    ctx.fill('evenodd');
  }
  // 海岸线与湖泊河流
  ctx.beginPath();
  for (const line of props.dataset.coast) pathRing(ctx, t, line, false);
  ctx.strokeStyle = 'rgba(70,110,140,0.55)'; // visual-tokens-allow: 地图海岸线自然色
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.beginPath();
  for (const ring of props.dataset.lakes) pathRing(ctx, t, ring);
  ctx.fillStyle = 'rgba(120,180,225,0.85)'; // visual-tokens-allow: 地图湖泊自然色
  ctx.fill('evenodd');
  ctx.beginPath();
  for (const line of props.dataset.rivers) pathRing(ctx, t, line, false);
  ctx.strokeStyle = 'rgba(60,130,200,0.8)'; // visual-tokens-allow: 地图河流自然色
  ctx.lineWidth = Math.max(0.9, view.value.scale * 0.7);
  ctx.stroke();
  // 现代参照线
  if (props.showModern && props.dataset.modern.length > 0) {
    ctx.beginPath();
    for (const ring of props.dataset.modern) pathRing(ctx, t, ring);
    ctx.strokeStyle = 'rgba(60,60,60,0.45)'; // visual-tokens-allow: 地图参照线
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // 疆域（切换淡入）
  const fade = fadeStart ? Math.min(1, (performance.now() - fadeStart) / 500) : 1;
  if (fade < 1 && prevRegions.length > 0) drawRegions(ctx, t, prevRegions, 1 - fade);
  drawRegions(ctx, t, props.regions, fade);
  if (props.compareRegions.length > 0) drawRegions(ctx, t, props.compareRegions, 1, true);
  // 政权标注
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const region of props.regions) {
    const [lon, lat] = regionAnchor(region);
    const [sx, sy] = toScreen(t, lon, lat);
    if (sx < -40 || sy < -20 || sx > t.w + 40 || sy > t.h + 20) continue;
    ctx.font = `700 ${Math.max(13, Math.min(20, 13 * view.value.scale))}px sans-serif`;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255,252,240,0.9)'; // visual-tokens-allow: 地图标注描边
    ctx.strokeText(region.label, sx, sy);
    ctx.fillStyle = '#3a2c14'; // visual-tokens-allow: 地图标注文字
    ctx.fillText(region.label, sx, sy);
  }
  // 地点标注：都城常显，河流山脉放大后显示
  for (const place of props.places) {
    if (place.kind !== 'capital' && view.value.scale < 1.35) continue;
    const [sx, sy] = toScreen(t, place.lon, place.lat);
    if (sx < -30 || sy < -20 || sx > t.w + 30 || sy > t.h + 20) continue;
    ctx.beginPath();
    if (place.kind === 'capital') {
      ctx.fillStyle = '#c0392b'; // visual-tokens-allow: 地图都城星标
      ctx.font = '16px sans-serif';
      ctx.fillText('★', sx, sy);
    } else {
      ctx.arc(sx, sy, 3, 0, Math.PI * 2);
      ctx.fillStyle = place.kind === 'river' ? '#2e6fb0' : '#7a5a34'; // visual-tokens-allow: 地图地点点
      ctx.fill();
    }
    ctx.font = '600 12px sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,252,240,0.9)'; // visual-tokens-allow: 地图标注描边
    const labelY = sy - (place.kind === 'capital' ? 14 : 10);
    ctx.strokeText(place.name, sx, labelY);
    ctx.fillStyle = '#33302a'; // visual-tokens-allow: 地图标注文字
    ctx.fillText(place.name, sx, labelY);
  }
  if (fade < 1) schedule();
}

function schedule() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(draw);
}

watch(
  () => props.regions,
  (_next, prev) => {
    prevRegions = prev ?? [];
    fadeStart = performance.now();
    schedule();
  },
);
watch(
  () => [props.compareRegions, props.places, props.showModern, props.dataset, view.value],
  () => schedule(),
  { deep: true },
);
watch(
  () => props.terrainSrc,
  (src) => {
    terrain = new Image();
    terrain.onload = () => schedule();
    terrain.src = src;
  },
  { immediate: true },
);

onMounted(() => {
  if (wrapRef.value) {
    resizeObs = new ResizeObserver(() => schedule());
    resizeObs.observe(wrapRef.value);
  }
  schedule();
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  resizeObs?.disconnect();
});

/* ---- 手势（PR B 启用 interactive） ---- */
const pointers = new Map<number, { x: number; y: number }>();
let lastPinch = 0;
let lastTap = 0;
let moved = 0;
let velocity = { x: 0, y: 0 };
let lastMoveAt = 0;
let inertiaRaf = 0;

function setView(next: MapView) {
  view.value = clampView(next, props.dataset);
}

function zoomAt(factor: number, cx?: number, cy?: number) {
  const t = transform();
  if (!t) return;
  const px = cx ?? t.w / 2;
  const py = cy ?? t.h / 2;
  const [lon, lat] = toLonLat(t, px, py);
  const scale = Math.min(4, Math.max(1, view.value.scale * factor));
  const size = worldSize(props.dataset);
  const fit = Math.min(t.w / size.w, t.h / size.h);
  const k = fit * scale;
  const [wx, wy] = project(lon, lat, t.centerLat);
  const ox = px - wx * k;
  const oy = py - wy * k;
  const tx = (ox - (t.w / 2 - (size.x0 + size.w / 2) * k)) / fit;
  const ty = (oy - (t.h / 2 - (size.y0 + size.h / 2) * k)) / fit;
  setView({ scale, tx, ty });
}

function onPointerDown(e: PointerEvent) {
  if (!props.interactive) return;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  moved = 0;
  velocity = { x: 0, y: 0 };
  cancelAnimationFrame(inertiaRaf);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    lastPinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
  }
}

function onPointerMove(e: PointerEvent) {
  if (!props.interactive || !pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId)!;
  const dx = e.clientX - prev.x;
  const dy = e.clientY - prev.y;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  moved += Math.abs(dx) + Math.abs(dy);
  const t = transform();
  if (!t) return;
  const size = worldSize(props.dataset);
  const fit = Math.min(t.w / size.w, t.h / size.h);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    if (lastPinch > 0 && dist > 0) {
      const rect = canvasRef.value!.getBoundingClientRect();
      zoomAt(dist / lastPinch, (a!.x + b!.x) / 2 - rect.left, (a!.y + b!.y) / 2 - rect.top);
    }
    lastPinch = dist;
  } else if (pointers.size === 1) {
    const now = performance.now();
    const dt = Math.max(now - lastMoveAt, 1);
    velocity = { x: dx / dt, y: dy / dt };
    lastMoveAt = now;
    setView({
      scale: view.value.scale,
      tx: view.value.tx + dx / fit,
      ty: view.value.ty + dy / fit,
    });
  }
}

function onPointerUp(e: PointerEvent) {
  if (!props.interactive) return;
  const wasSingle = pointers.size === 1;
  pointers.delete(e.pointerId);
  const rect = canvasRef.value?.getBoundingClientRect();
  if (!rect) return;
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  if (wasSingle && moved < 8) {
    const now = performance.now();
    if (now - lastTap < 320) {
      zoomAt(view.value.scale >= 3.9 ? 0.25 : 1.8, sx, sy);
      lastTap = 0;
      return;
    }
    lastTap = now;
    // 点选：先地点后政权
    const t = transform();
    if (t) {
      for (const place of props.places) {
        const [px, py] = toScreen(t, place.lon, place.lat);
        if (Math.hypot(px - sx, py - sy) <= 24) { emit('pick-place', place); return; }
      }
      const [lon, lat] = toLonLat(t, sx, sy);
      const hit = hitRegion(lon, lat, props.regions);
      if (hit) emit('pick-region', hit.label);
    }
    return;
  }
  // 惯性
  if (wasSingle && (Math.abs(velocity.x) > 0.25 || Math.abs(velocity.y) > 0.25)) {
    const step = () => {
      const t = transform();
      if (!t) return;
      const size = worldSize(props.dataset);
      const fit = Math.min(t.w / size.w, t.h / size.h);
      setView({
        scale: view.value.scale,
        tx: view.value.tx + (velocity.x * 16) / fit,
        ty: view.value.ty + (velocity.y * 16) / fit,
      });
      velocity = { x: velocity.x * 0.92, y: velocity.y * 0.92 };
      if (Math.abs(velocity.x) > 0.02 || Math.abs(velocity.y) > 0.02) {
        inertiaRaf = requestAnimationFrame(step);
      }
    };
    inertiaRaf = requestAnimationFrame(step);
  }
}

function onWheel(e: WheelEvent) {
  if (!props.interactive) return;
  e.preventDefault();
  const rect = canvasRef.value!.getBoundingClientRect();
  zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - rect.left, e.clientY - rect.top);
}

function resetView() { setView({ scale: 1, tx: 0, ty: 0 }); }
function zoomIn() { zoomAt(1.5); }
function zoomOut() { zoomAt(1 / 1.5); }

defineExpose({ resetView, zoomIn, zoomOut, view });
</script>

<template>
  <div ref="wrapRef" class="geo-map-wrap">
    <canvas
      ref="canvasRef"
      class="history-map-canvas"
      :class="{ interactive }"
      role="img"
      :aria-label="label"
      :data-scale="view.scale.toFixed(2)"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel="onWheel"
    />
    <div v-if="interactive" class="geo-map-controls">
      <button type="button" aria-label="放大地图" @click="zoomIn">＋</button>
      <button type="button" aria-label="缩小地图" @click="zoomOut">－</button>
      <button type="button" aria-label="复位地图" @click="resetView">⌂</button>
    </div>
  </div>
</template>

<style scoped>
.geo-map-wrap {
  position: relative;
  width: 100%;
}
.history-map-canvas {
  display: block;
  width: 100%;
  height: min(62vw, 520px);
  min-height: 300px;
  border-radius: var(--ss-radius-md);
}
.history-map-canvas.interactive {
  touch-action: none;
  cursor: grab;
}
.history-map-canvas.interactive:active {
  cursor: grabbing;
}
.geo-map-controls {
  position: absolute;
  right: var(--ss-space-2);
  bottom: var(--ss-space-2);
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
}
.geo-map-controls button {
  width: 44px;
  height: 44px;
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-soft);
  background: var(--surface-glass-strong);
  color: var(--text-primary);
  font-size: var(--ss-font-size-lg);
  cursor: pointer;
}
</style>
