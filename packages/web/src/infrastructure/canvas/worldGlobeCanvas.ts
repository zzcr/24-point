import type { WorldExtremeItem } from '../../data/world/extremes';
import { getSharedEarth3DRenderer, spinEarthPrograde, type Earth3DRenderer } from './earth3d';
import { findNearestHit, fitCanvasFont } from './hitTest';
import { VisibilityGate } from './visibilityGate';

const AUTO_SPIN_RAD_PER_SEC = 0.24;
// Clouds ride along with the prograde spin and drift slightly faster eastward (westerlies).
const CLOUD_DRIFT_RAD_PER_SEC = 0.055;

/** Advances the viewer-facing longitude by one auto-rotate frame (west -> east). */
export function advanceAutoSpin(spinRad: number, dtSec: number): number {
  return spinEarthPrograde(spinRad, dtSec, AUTO_SPIN_RAD_PER_SEC);
}

interface HitMarker {
  id: string;
  x: number;
  y: number;
  z: number;
  r: number;
}

/**
 * Interactive 2-axis draggable 3D Earth Globe for World Extremes!
 * - Drag in ANY direction (yaw + pitch) with smooth momentum
 * - Click any of the 12 glowing 3D landmarks directly on the globe
 * - Smooth spring fly-to camera + glowing 3D flight arc between landmarks
 * - Fullscreen & Eye-Care Mode compatible
 */
export class WorldGlobeController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private earth3D: Earth3DRenderer;
  private onSelectLandmark: (id: string) => void;
  private extremes: readonly WorldExtremeItem[];

  private width = 0;
  private height = 0;
  private rafId: number | null = null;
  private gate: VisibilityGate | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastFrameMs = 0;

  // 2-axis camera state
  private spinRad = (86.93 * Math.PI) / 180;
  private pitchRad = (24 * Math.PI) / 180;
  private targetSpinRad: number | null = null;
  private targetPitchRad: number | null = null;
  private velSpin = 0;
  private velPitch = 0;
  private zoom = 1;
  private autoRotate = false;
  private cloudAngle = 0;
  private reducedMotion = false;
  private eyeCareMode = false;

  // Selection & flight arc state
  private selectedId = 'everest';
  private hoveredId: string | null = null;
  private prevLandmark: WorldExtremeItem | null = null;
  private arcProgress = 1;
  private hitMarkers: HitMarker[] = [];

  // Pointer drag state
  private dragging = false;
  private pointerMoved = false;
  private lastX = 0;
  private lastY = 0;

  constructor(
    canvas: HTMLCanvasElement,
    initialSelectedId: string,
    onSelectLandmark: (id: string) => void,
    extremes: readonly WorldExtremeItem[],
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.earth3D = getSharedEarth3DRenderer();
    this.onSelectLandmark = onSelectLandmark;
    this.extremes = extremes;

    const initial = extremes.find((w) => w.id === initialSelectedId) ?? extremes[0]!;
    this.selectedId = initial.id;
    this.spinRad = (initial.lon * Math.PI) / 180;
    this.pitchRad = Math.max(-1.05, Math.min(1.05, (initial.lat * Math.PI) / 180));

    this.resize();
    window.addEventListener('resize', this.resize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handleHoverMove);
    window.addEventListener('pointermove', this.handleDragMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.gate = new VisibilityGate(this.canvas, (active) => {
      if (active) this.start();
      else this.stopLoop();
    });
    this.start();
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  setEyeCareMode(enabled: boolean): void {
    this.eyeCareMode = enabled;
  }

  setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    if (enabled) {
      this.targetSpinRad = null;
      this.targetPitchRad = null;
    }
  }

  adjustZoom(delta: number): void {
    this.zoom = Math.max(0.82, Math.min(1.38, this.zoom + delta));
  }

  /**
   * Preset camera views instead of pinch zoom (mobile zoom is locked):
   * one tap flies back to a known framing so kids never get lost.
   */
  flyToView(view: 'china' | 'panorama' | 'north-pole'): void {
    this.autoRotate = false;
    this.velSpin = 0;
    this.velPitch = 0;
    const presets = {
      china: { lon: 105, lat: 32, zoom: 1.08 },
      panorama: { lon: 20, lat: 18, zoom: 0.82 },
      'north-pole': { lon: 90, lat: 62, zoom: 0.95 },
    } as const;
    const preset = presets[view];
    this.zoom = preset.zoom;
    const rawTargetSpin = (preset.lon * Math.PI) / 180;
    let diff = ((rawTargetSpin - this.spinRad + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    this.targetSpinRad = this.spinRad + diff;
    this.targetPitchRad = Math.max(-1.05, Math.min(1.05, (preset.lat * Math.PI) / 180));
  }

  forceResize(): void {
    this.resize();
  }

  /**
   * Smoothly flies the 3D globe camera to center on a World Extreme landmark!
   */
  flyToLandmark(id: string): void {
    const next = this.extremes.find((w) => w.id === id);
    if (!next) return;

    const prev = this.extremes.find((w) => w.id === this.selectedId) ?? null;
    if (prev && prev.id !== next.id) {
      this.prevLandmark = prev;
      this.arcProgress = 0;
    }
    this.selectedId = next.id;
    this.autoRotate = false;
    this.velSpin = 0;
    this.velPitch = 0;

    // Choose shortest angular path in longitude
    const rawTargetSpin = (next.lon * Math.PI) / 180;
    let diff = ((rawTargetSpin - this.spinRad + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    this.targetSpinRad = this.spinRad + diff;
    this.targetPitchRad = Math.max(-1.05, Math.min(1.05, (next.lat * Math.PI) / 180));
  }

  destroy(): void {
    this.gate?.destroy();
    this.gate = null;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handleHoverMove);
    window.removeEventListener('pointermove', this.handleDragMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(260, rect.width || 500);
    this.height = Math.max(260, rect.height || 380);
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.draw(performance.now());
  };

  private getPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private findHitMarker(x: number, y: number): HitMarker | null {
    // Hit radius floored at 22px (44px touch target) even though pins draw small.
    return findNearestHit(this.hitMarkers, x, y);
  }

  private handlePointerDown = (e: PointerEvent): void => {
    const pt = this.getPoint(e);
    this.dragging = true;
    this.pointerMoved = false;
    this.lastX = pt.x;
    this.lastY = pt.y;
    this.targetSpinRad = null;
    this.targetPitchRad = null;
    this.velSpin = 0;
    this.velPitch = 0;
    this.canvas.setPointerCapture?.(e.pointerId);
  };

  private handleHoverMove = (e: PointerEvent): void => {
    if (this.dragging) return;
    const pt = this.getPoint(e);
    const hit = this.findHitMarker(pt.x, pt.y);
    this.hoveredId = hit?.id ?? null;
    this.canvas.style.cursor = hit ? 'pointer' : 'grab';
  };

  private handleDragMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const pt = this.getPoint(e);
    const dx = pt.x - this.lastX;
    const dy = pt.y - this.lastY;
    if (Math.hypot(dx, dy) > 3) {
      this.pointerMoved = true;
    }
    this.lastX = pt.x;
    this.lastY = pt.y;

    const sensitivity = 0.0082 / this.zoom;
    this.spinRad -= dx * sensitivity;
    this.pitchRad = Math.max(-1.12, Math.min(1.12, this.pitchRad + dy * sensitivity));
    this.velSpin = -dx * sensitivity * 0.45;
    this.velPitch = dy * sensitivity * 0.45;
    this.autoRotate = false;
    this.canvas.style.cursor = 'grabbing';
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.dragging) return;
    this.dragging = false;
    this.canvas.style.cursor = 'grab';

    if (!this.pointerMoved) {
      const pt = this.getPoint(e);
      const hit = this.findHitMarker(pt.x, pt.y);
      if (hit) {
        this.flyToLandmark(hit.id);
        this.onSelectLandmark(hit.id);
      }
    }
  };

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private start(): void {
    if (this.rafId !== null || (this.gate && !this.gate.active)) return;
    this.lastFrameMs = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      if (!this.reducedMotion) {
        this.cloudAngle =
          (((this.cloudAngle - dt * CLOUD_DRIFT_RAD_PER_SEC) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      }

      if (this.arcProgress < 1) {
        this.arcProgress = Math.min(1, this.arcProgress + dt * 1.9);
      }

      if (!this.dragging) {
        if (this.targetSpinRad !== null && this.targetPitchRad !== null) {
          const lerp = Math.min(1, dt * 6.5);
          this.spinRad += (this.targetSpinRad - this.spinRad) * lerp;
          this.pitchRad += (this.targetPitchRad - this.pitchRad) * lerp;
          if (
            Math.abs(this.targetSpinRad - this.spinRad) < 0.004 &&
            Math.abs(this.targetPitchRad - this.pitchRad) < 0.004
          ) {
            this.spinRad = this.targetSpinRad;
            this.pitchRad = this.targetPitchRad;
            this.targetSpinRad = null;
            this.targetPitchRad = null;
          }
        } else if (this.autoRotate && !this.reducedMotion) {
          this.spinRad = advanceAutoSpin(this.spinRad, dt);
        } else if (Math.abs(this.velSpin) > 0.0005 || Math.abs(this.velPitch) > 0.0005) {
          this.spinRad += this.velSpin;
          this.pitchRad = Math.max(-1.12, Math.min(1.12, this.pitchRad + this.velPitch));
          this.velSpin *= 0.91;
          this.velPitch *= 0.91;
        }
      }

      this.draw(now);
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  private draw(now: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    // Rich deep cosmic space backdrop (softened in Eye-Care Mode)
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 24, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    if (this.eyeCareMode) {
      bg.addColorStop(0, '#1d3640');
      bg.addColorStop(0.65, '#13242b');
      bg.addColorStop(1, '#0d191e');
    } else {
      bg.addColorStop(0, '#182563');
      bg.addColorStop(0.6, '#0c133b');
      bg.addColorStop(1, '#05081c');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Calm starfield dots
    for (let i = 0; i < 48; i++) {
      const sx = (((i * 223 + 17) % 1000) / 1000) * w;
      const sy = (((i * 389 + 53) % 1000) / 1000) * h;
      const alpha = this.eyeCareMode ? 0.28 : 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(now * 0.0014 + i * 1.6));
      ctx.fillStyle = `rgba(224, 242, 254, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 6 === 0 ? 1.6 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    const cx = w * 0.5;
    const cy = h * 0.5;
    const baseR = Math.min(w, h) * 0.38;
    const radius = baseR * this.zoom;

    // Subtle outer sci-fi orbital ring halo around 3D Earth
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Render photorealistic 3D Blue Marble Earth!
    const sphereOpts = {
      cx,
      cy,
      radius,
      tiltRad: 0,
      spinRad: this.spinRad,
      pitchRad: this.pitchRad,
      // Front-upper-right studio sunlight so plateaus, mountain ridges & deserts cast crisp 3D relief!
      sunDir: { x: 0.62, y: -0.34, z: 0.71 },
      cloudOffsetRad: this.cloudAngle,
      bufferSize: Math.min(360, Math.max(220, Math.round(radius * 2.15))),
    };
    this.earth3D.drawSphere(ctx, sphereOpts);

    // Draw golden 3D flight arc from previous landmark to newly selected landmark
    if (this.prevLandmark && this.arcProgress < 1) {
      const target = this.extremes.find((item) => item.id === this.selectedId);
      if (target) {
        const p1 = this.earth3D.projectLatLon(this.prevLandmark.lat, this.prevLandmark.lon, sphereOpts);
        const p2 = this.earth3D.projectLatLon(target.lat, target.lon, sphereOpts);
        if (p1.z > -0.25 && p2.z > -0.25) {
          const midX = (p1.x + p2.x) * 0.5;
          const midY = (p1.y + p2.y) * 0.5 - radius * 0.34;
          ctx.save();
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.85 * (1 - this.arcProgress * 0.5)})`;
          ctx.lineWidth = 2.6;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.quadraticCurveTo(midX, midY, p2.x, p2.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Project all 12 World Extremes markers onto the 3D globe and sort back-to-front
    this.hitMarkers = [];
    const projected = this.extremes
      .map((item) => ({
        item,
        proj: this.earth3D.projectLatLon(item.lat, item.lon, sphereOpts),
      }))
      .filter((entry) => entry.proj.z > 0.04)
      .sort((a, b) => a.proj.z - b.proj.z);

    const pulse = (now % 1800) / 1800;

    for (const { item, proj } of projected) {
      const isSelected = item.id === this.selectedId;
      const isHovered = item.id === this.hoveredId;
      const pinR = isSelected ? 11 : isHovered ? 9.5 : 7.5;

      this.hitMarkers.push({
        id: item.id,
        x: proj.x,
        y: proj.y,
        z: proj.z,
        r: pinR,
      });

      ctx.save();
      if (isSelected) {
        // Gentle expanding targeting ring on the selected 3D landmark
        ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - pulse) * (this.eyeCareMode ? 0.55 : 0.9)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, 10 + pulse * 18, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Glowing 3D marker. Keep the marker text-free; the callout below is Chinese-only.
      ctx.fillStyle = isSelected ? '#f59e0b' : item.accent;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = isSelected ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, pinR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Floating callout pill for selected or hovered landmark
      if (isSelected || isHovered) {
        const dx = proj.x - cx;
        const dy = proj.y - cy;
        const d = Math.hypot(dx, dy) || 1;
        const tipX = proj.x + (dx / d) * 18;
        const tipY = proj.y + (dy / d) * 18 - 14;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(proj.x, proj.y - pinR);
        ctx.lineTo(tipX, tipY + 10);
        ctx.stroke();

        const label = item.title;
        ctx.font = '900 12px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(label).width;
        const pw = tw + 18;
        const ph = 24;
        const px = Math.max(8, Math.min(w - pw - 8, tipX - pw * 0.5));
        // Keep the callout inside the stage and clear of the bottom hint bar.
        const py = Math.max(8, Math.min(h - ph - 30, tipY - ph + 10));

        ctx.fillStyle = isSelected ? 'rgba(15, 23, 62, 0.92)' : 'rgba(15, 23, 62, 0.82)';
        ctx.strokeStyle = isSelected ? '#fde047' : item.accent;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, px + pw * 0.5, py + ph * 0.5 + 0.5);
      }

      ctx.restore();
    }

    // Bottom interaction cue (font shrinks to fit, never clipped on narrow screens)
    ctx.fillStyle = 'rgba(203, 213, 245, 0.78)';
    const hint = w < 500 ? '左右拖动地球 · 点发光地标飞往实地！' : '任意方向拖动 3D 地球 · 点击发光地标飞往实地并欣赏实景大图！';
    fitCanvasFont(ctx, hint, w - 20, 700, 12);
    ctx.textAlign = 'center';
    ctx.fillText(hint, w * 0.5, h - 12);
  }
}
