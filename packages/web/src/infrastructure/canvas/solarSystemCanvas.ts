import type { SolarBody } from '../../data/cosmos/solarBodies';
import { findNearestHit, fitCanvasFont } from './hitTest';
import { VisibilityGate } from './visibilityGate';

interface HitBody {
  id: string;
  x: number;
  y: number;
  r: number;
}

/**
 * Interactive 60fps 3D-Perspective Solar System Orrery Canvas:
 * - Volumetric Sun + all 8 planets (with Jupiter's Red Spot, Saturn's 3D rings,
 *   Earth's orbiting Moon, and Mars–Jupiter Asteroid Belt!)
 * - Proper 3D painter's depth occlusion
 * - Click any planet directly on the canvas to spotlight & inspect it
 * - Toggle 3D perspective vs Top-Down view, Play/Pause, Speed, and Fullscreen!
 */
export class SolarSystemController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private onSelectBody: (id: string) => void;

  private width = 0;
  private height = 0;
  private rafId: number | null = null;
  private gate: VisibilityGate | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastFrameMs = 0;

  private simTime = 14.5;
  private playing = true;
  private speed = 1;
  private topDown = false;
  private selectedId = 'saturn';
  private hoveredId: string | null = null;
  private reducedMotion = false;
  private eyeCareMode = false;
  private hitBodies: HitBody[] = [];
  private bodies: readonly SolarBody[];

  // Pointer drag state: a drag scrubs orbit time with inertia and never
  // selects; only a clean tap (little movement) selects a body.
  private dragging = false;
  private pointerMoved = false;
  private lastX = 0;
  private scrubVel = 0;
  // Label boxes drawn this frame, for anti-collision (selected wins).
  private labelBoxes: { x: number; y: number; w: number; h: number }[] = [];

  // Pre-seeded asteroid belt particles (between Mars 0.49 and Jupiter 0.64)
  private asteroids: { rFactor: number; angle: number; speed: number; size: number }[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    initialSelectedId: string,
    onSelectBody: (id: string) => void,
    bodies: readonly SolarBody[],
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.selectedId = initialSelectedId;
    this.onSelectBody = onSelectBody;
    this.bodies = bodies;

    for (let i = 0; i < 88; i++) {
      this.asteroids.push({
        rFactor: 0.545 + (((i * 37) % 100) / 100) * 0.052,
        angle: ((i * 137.5) % 360) * (Math.PI / 180),
        speed: 0.25 + (i % 5) * 0.04,
        size: i % 4 === 0 ? 1.7 : 1.1,
      });
    }

    this.resize();
    window.addEventListener('resize', this.resize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    }
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handleHover);
    window.addEventListener('pointermove', this.handleDragMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.gate = new VisibilityGate(this.canvas, (active) => {
      if (active) this.start();
      else this.stopLoop();
    });
    this.start();
  }

  setSelectedId(id: string): void {
    this.selectedId = id;
    this.draw(performance.now());
  }

  setPlaying(playing: boolean): void {
    this.playing = playing;
  }

  setSpeed(speed: number): void {
    this.speed = speed;
  }

  setTopDown(topDown: boolean): void {
    this.topDown = topDown;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  setEyeCareMode(enabled: boolean): void {
    this.eyeCareMode = enabled;
  }

  forceResize(): void {
    this.resize();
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
    this.canvas.removeEventListener('pointermove', this.handleHover);
    window.removeEventListener('pointermove', this.handleDragMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private resize = (): void => {
    const target = this.canvas.parentElement ?? this.canvas;
    const rect = target.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(280, Math.round(rect.width || 620));
    this.height = Math.max(280, Math.round(rect.height || 430));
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

  private findHit(x: number, y: number): HitBody | null {
    // Hit radius floored at 22px (44px touch target) even for tiny planets.
    return findNearestHit(this.hitBodies, x, y, 13);
  }

  private handleHover = (e: PointerEvent): void => {
    if (this.dragging) return;
    const pt = this.getPoint(e);
    const hit = this.findHit(pt.x, pt.y);
    this.hoveredId = hit?.id ?? null;
    this.canvas.style.cursor = hit ? 'pointer' : 'grab';
  };

  private handlePointerDown = (e: PointerEvent): void => {
    const pt = this.getPoint(e);
    this.dragging = true;
    this.pointerMoved = false;
    this.lastX = pt.x;
    this.scrubVel = 0;
    this.canvas.setPointerCapture?.(e.pointerId);
  };

  private handleDragMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const pt = this.getPoint(e);
    const dx = pt.x - this.lastX;
    if (Math.abs(dx) > 3) {
      this.pointerMoved = true;
    }
    this.lastX = pt.x;
    if (this.pointerMoved) {
      // Dragging scrubs orbit time (like spinning the orrery by hand).
      const delta = dx * 0.012;
      this.simTime += delta;
      this.scrubVel = delta;
      this.canvas.style.cursor = 'grabbing';
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.dragging) return;
    this.dragging = false;
    this.canvas.style.cursor = 'grab';
    if (this.pointerMoved) return; // a drag never selects: no more mis-taps
    const pt = this.getPoint(e);
    const hit = this.findHit(pt.x, pt.y);
    if (hit) {
      this.selectedId = hit.id;
      this.onSelectBody(hit.id);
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

      if (this.playing && !this.reducedMotion) {
        this.simTime += dt * 0.55 * this.speed;
      }

      // Drag-scrub inertia, aligned with the world globe's momentum feel.
      if (!this.dragging && Math.abs(this.scrubVel) > 0.0004) {
        this.simTime += this.scrubVel;
        this.scrubVel *= 0.91;
      }

      this.draw(now);
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  private drawPlanetBody(
    ctx: CanvasRenderingContext2D,
    body: SolarBody,
    x: number,
    y: number,
    r: number,
    isSelected: boolean,
    isHovered: boolean,
    now: number,
  ): void {
    ctx.save();

    // Saturn / Uranus Back Ring half
    if (body.hasRings) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(body.id === 'uranus' ? 1.38 : -0.32);
      ctx.strokeStyle = body.ringColor ?? 'rgba(253, 230, 138, 0.8)';
      ctx.lineWidth = body.id === 'saturn' ? Math.max(3, r * 0.34) : Math.max(1.5, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.65, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3D Lit Planet Sphere
    const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.08, x, y, r);
    grad.addColorStop(0, body.accentColor);
    grad.addColorStop(0.55, body.color);
    grad.addColorStop(1, '#090d24');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Jupiter bands & Great Red Spot!
    if (body.hasRedSpot && r >= 10) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(254, 215, 170, 0.32)';
      ctx.fillRect(x - r, y - r * 0.45, r * 2, r * 0.22);
      ctx.fillRect(x - r, y + r * 0.08, r * 2, r * 0.2);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(x + r * 0.22, y + r * 0.24, r * 0.28, r * 0.16, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Earth's orbiting tiny Moon!
    if (body.id === 'earth') {
      const mAngle = this.simTime * 5.2;
      const mx = x + Math.cos(mAngle) * (r * 1.85);
      const my = y + Math.sin(mAngle) * (r * 1.15);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(2, r * 0.26), 0, Math.PI * 2);
      ctx.fill();
    }

    // Saturn / Uranus Front Ring half (passes over planet!)
    if (body.hasRings) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(body.id === 'uranus' ? 1.38 : -0.32);
      ctx.strokeStyle = body.ringColor ?? 'rgba(253, 230, 138, 0.85)';
      ctx.lineWidth = body.id === 'saturn' ? Math.max(3, r * 0.34) : Math.max(1.5, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.65, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // Selected / Hovered targeting ring
    if (isSelected || isHovered) {
      const pulse = (now % 1800) / 1800;
      ctx.strokeStyle = isSelected ? '#fde047' : 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = isSelected ? 2.2 : 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(x, y, r + 6 + (isSelected ? Math.sin(pulse * Math.PI) * 2.5 : 0), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Planet name label with anti-collision: the selected label always
    // shows; a non-selected label that would overlap an already-drawn
    // label is skipped this frame instead of stacking glyphs.
    ctx.font = isSelected
      ? '900 12px "PingFang SC", "Microsoft YaHei", sans-serif'
      : '700 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    const labelW = ctx.measureText(body.name).width;
    const labelBox = { x: x - labelW / 2 - 2, y: y + r + 4, w: labelW + 4, h: 15 };
    const collides = this.labelBoxes.some(
      (box) =>
        labelBox.x < box.x + box.w && labelBox.x + labelBox.w > box.x && labelBox.y < box.y + box.h && labelBox.y + labelBox.h > box.y,
    );
    if (isSelected || !collides) {
      this.labelBoxes.push(labelBox);
      ctx.textAlign = 'center';
      ctx.fillStyle = isSelected ? '#fde047' : 'rgba(226, 232, 240, 0.88)';
      ctx.fillText(body.name, x, y + r + 15);
    }

    ctx.restore();
  }

  private drawSunCenter(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, now: number): void {
    const isSel = this.selectedId === 'sun';
    // 日冕光芒：12 道柔和光芒缓慢旋转（减弱动效时静止），克制不抢行星。
    const coronaRot = this.reducedMotion ? 0 : now * 0.00004;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(coronaRot);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const len = r * (i % 2 === 0 ? 2.15 : 1.7);
      const grad = ctx.createLinearGradient(
        Math.cos(ang) * r * 0.9,
        Math.sin(ang) * r * 0.9,
        Math.cos(ang) * len,
        Math.sin(ang) * len,
      );
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.5)');
      grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r * 0.95, Math.sin(ang) * r * 0.95);
      ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();
    const halo = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 2.8);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    halo.addColorStop(0.35, 'rgba(251, 146, 60, 0.34)');
    halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.8, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.4, '#fef08a');
    core.addColorStop(0.75, '#f97316');
    core.addColorStop(1, '#dc2626');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    if (isSel) {
      const pulse = (now % 1800) / 1800;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, r + 8 + Math.sin(pulse * Math.PI) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private draw(now: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    // Deep cosmic backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    if (this.eyeCareMode) {
      bg.addColorStop(0, '#1e343d');
      bg.addColorStop(0.65, '#132229');
      bg.addColorStop(1, '#0b161b');
    } else {
      bg.addColorStop(0, '#18215c');
      bg.addColorStop(0.55, '#0b1033');
      bg.addColorStop(1, '#040717');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Calm starfield
    for (let i = 0; i < 65; i++) {
      const sx = (((i * 211 + 29) % 1000) / 1000) * w;
      const sy = (((i * 373 + 61) % 1000) / 1000) * h;
      const a = this.eyeCareMode ? 0.25 : 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(now * 0.0014 + i));
      ctx.fillStyle = `rgba(224, 242, 254, ${a})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 7 === 0 ? 1.6 : 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    const cx = w * 0.5;
    const cy = h * 0.5;
    const squashY = this.topDown ? 0.92 : 0.52;
    const maxOrbitRx = Math.min(w * 0.45, (h * 0.43) / squashY);
    const scaleFactor = Math.min(1.25, Math.max(0.7, maxOrbitRx / 260));

    // Draw 8 elliptical orbits
    const planets = this.bodies.filter((b) => b.order > 0);
    for (const p of planets) {
      const rx = p.orbitRadiusFactor * maxOrbitRx;
      const ry = rx * squashY;
      const isSel = p.id === this.selectedId;
      ctx.strokeStyle = isSel ? 'rgba(253, 224, 71, 0.72)' : 'rgba(148, 163, 224, 0.24)';
      ctx.lineWidth = isSel ? 2.2 : 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw Mars-Jupiter Asteroid Belt
    ctx.fillStyle = 'rgba(186, 200, 230, 0.36)';
    for (const ast of this.asteroids) {
      const a = ast.angle + this.simTime * ast.speed * 0.4;
      const rx = ast.rFactor * maxOrbitRx;
      const ax = cx + Math.cos(a) * rx;
      const ay = cy + Math.sin(a) * rx * squashY;
      ctx.beginPath();
      ctx.arc(ax, ay, ast.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Compute 3D screen positions & Z-depth for painter's ordering (back -> Sun -> front)
    this.hitBodies = [];
    const sunR = 23 * scaleFactor;
    const renderItems: { body: SolarBody; x: number; y: number; r: number; z: number }[] = [
      { body: this.bodies[0]!, x: cx, y: cy, r: sunR, z: 0 },
    ];

    planets.forEach((p, idx) => {
      const phaseOffset = idx * 1.15 + 0.4;
      const angle = this.simTime * p.orbitSpeed + phaseOffset;
      const rx = p.orbitRadiusFactor * maxOrbitRx;
      const ry = rx * squashY;
      const x = cx + Math.cos(angle) * rx;
      const y = cy + Math.sin(angle) * ry;
      const z = Math.sin(angle); // -1 back, +1 front
      const depthScale = this.topDown ? 1 : 0.86 + (z + 1) * 0.5 * 0.3;
      const r = Math.max(4.5, p.visualRadius * scaleFactor * depthScale);
      renderItems.push({ body: p, x, y, r, z });
    });

    renderItems.sort((a, b) => a.z - b.z);

    // Reserve the selected planet's label space first so it always wins
    // label anti-collision regardless of painter order.
    this.labelBoxes = [];
    const selectedItem = renderItems.find((item) => item.body.id === this.selectedId && item.body.id !== 'sun');
    if (selectedItem) {
      ctx.font = '900 12px "PingFang SC", "Microsoft YaHei", sans-serif';
      const labelW = ctx.measureText(selectedItem.body.name).width;
      this.labelBoxes.push({
        x: selectedItem.x - labelW / 2 - 2,
        y: selectedItem.y + selectedItem.r + 4,
        w: labelW + 4,
        h: 15,
      });
    }

    for (const item of renderItems) {
      this.hitBodies.push({ id: item.body.id, x: item.x, y: item.y, r: item.r });
      if (item.body.id === 'sun') {
        this.drawSunCenter(ctx, item.x, item.y, item.r, now);
      } else {
        this.drawPlanetBody(
          ctx,
          item.body,
          item.x,
          item.y,
          item.r,
          item.body.id === this.selectedId,
          item.body.id === this.hoveredId,
          now,
        );
      }
    }

    // Hint bar at bottom (font shrinks to fit, never clipped)
    ctx.fillStyle = 'rgba(203, 213, 245, 0.78)';
    const hint = w < 500 ? '左右拖动转一转 · 点行星看档案！' : '点击太阳或任意一颗八大行星，立刻查看它的宇宙之最档案！';
    fitCanvasFont(ctx, hint, w - 20, 700, 12);
    ctx.textAlign = 'center';
    ctx.fillText(hint, w * 0.5, h - 12);
  }
}
