import { computeCityAstronomy } from '../../core/science/astronomy';
import type { ChinaCity } from '../../data/science/cities';
import type { EarthLabMode } from '../../data/science/types';
import { getSharedEarth3DRenderer, type Earth3DRenderer, type Vec3 } from './earth3d';
import { fitCanvasFont } from './hitTest';
import { VisibilityGate } from './visibilityGate';

/** Default playback pace: half an hour per second, so a full day takes ~48s
 *  and kids can follow the guide narration (was 2.1h/s, a day in ~11s). */
export const EARTH_DAY_HOURS_PER_SEC = 0.5;
/** Seasons pace: a full year in ~48s at normal speed (was 26deg/s, ~14s). */
export const EARTH_YEAR_DEG_PER_SEC = 7.5;

export type { EarthLabMode };

export interface EarthLabState {
  mode: EarthLabMode;
  cityId: string;
  playing: boolean;
  speed: number; // 0.5 | 1 | 2
  /** 0..24 Beijing Time (UTC+8, meridian 120°E) */
  hour: number;
  /** 0..360 orbit angle: 0 = Spring (Mar 21), 90 = Summer (Jun 21), 180 = Autumn (Sep 23), 270 = Winter (Dec 22) */
  orbitDeg: number;
  /** Axial tilt in degrees (real = 23.5, experiment range 0..45) */
  tiltDeg: number;
  showRays: boolean;
  showGuides: boolean;
}

export interface EarthDerivedInfo {
  city: ChinaCity;
  timePhase: string;
  beijingTimeText: string;
  localSolarHour: number;
  localSolarText: string;
  dayNightTip: string;
  monthLabel: string;
  solarTerm: string;
  northSeason: string;
  southSeason: string;
  cityTempC: number;
  cityDaylightHours: number;
  noonElevationDeg: number;
  sunriseText: string;
  sunsetText: string;
  sunDirectLabel: string;
  seasonTip: string;
}

function formatHourClock(h: number): string {
  const norm = ((h % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function deriveEarthInfo(state: EarthLabState, cities: readonly ChinaCity[]): EarthDerivedInfo {
  const city = cities.find((item) => item.id === state.cityId) ?? cities[0]!;
  const bjt = ((state.hour % 24) + 24) % 24;
  const beijingTimeText = formatHourClock(bjt);

  // Real local solar time based on longitude difference from 120°E
  const localSolarHour = (((bjt - (120 - city.lon) / 15) % 24) + 24) % 24;
  const localSolarText = formatHourClock(localSolarHour);

  const astro = computeCityAstronomy(city, state.orbitDeg, state.tiltDeg);
  const sunriseText = formatHourClock(astro.sunriseHour);
  const sunsetText = formatHourClock(astro.sunsetHour);

  let timePhase = '深夜星空';
  let dayNightTip = `现在${city.name}转到了背对太阳的夜半球，城市万家灯火点亮！地球绕地轴自西向东转一圈约 24 小时哦~`;

  if (localSolarHour >= 5 && localSolarHour < 7.5) {
    timePhase = '清晨日出';
    dayNightTip = `${city.name}正随着地球自西向东穿过金橙色的晨昏线！太阳从东方地平线升起，新的一天开始啦！`;
  } else if (localSolarHour >= 7.5 && localSolarHour < 11) {
    timePhase = '明媚上午';
    dayNightTip = `${city.name}已完全转入阳光照耀的昼半球，太平洋和南海闪烁着太阳金光，上午时光充满活力！`;
  } else if (localSolarHour >= 11 && localSolarHour < 14) {
    timePhase = '正午烈日';
    dayNightTip = `${city.name}正对着太阳！此刻太阳挂在天空最高处（正午太阳高度约 ${astro.noonElevationDeg}°），影子是一天中最短的！`;
  } else if (localSolarHour >= 14 && localSolarHour < 17) {
    timePhase = '温暖下午';
    dayNightTip = `地球继续向东旋转，从${city.name}抬头看太阳正慢慢向西边移动——其实是我们脚下的地球一直在平稳转动！`;
  } else if (localSolarHour >= 17 && localSolarHour < 19.5) {
    timePhase = '傍晚夕阳';
    dayNightTip = `${city.name}即将转入背阳阴影区，大气把阳光折射成温暖的晚霞，很快就要迎来璀璨星空啦！`;
  }

  const deg = ((state.orbitDeg % 360) + 360) % 360;
  const rad = (deg * Math.PI) / 180;
  const seasonalSin = Math.sin(rad);

  const dayOfYear = Math.round((80 + (deg / 360) * 365) % 365);
  const monthApprox = Math.min(12, Math.max(1, Math.floor(dayOfYear / 30.4375) + 1));
  const dayApprox = Math.max(1, Math.min(28, Math.round(dayOfYear - (monthApprox - 1) * 30.4375) + 1));
  const monthLabel = `${monthApprox}月${dayApprox}日`;

  let solarTerm = '公转进行中';
  if (deg < 15 || deg >= 345) solarTerm = '春分附近';
  else if (deg >= 75 && deg <= 105) solarTerm = '夏至附近';
  else if (deg >= 165 && deg <= 195) solarTerm = '秋分附近';
  else if (deg >= 255 && deg <= 285) solarTerm = '冬至附近';

  let northSeason = '春季';
  let southSeason = '秋季';

  if (state.tiltDeg < 2) {
    northSeason = '四季不变';
    southSeason = '四季不变';
  } else if (deg >= 45 && deg < 135) {
    northSeason = '夏季';
    southSeason = '冬季';
  } else if (deg >= 135 && deg < 225) {
    northSeason = '秋季';
    southSeason = '春季';
  } else if (deg >= 225 && deg < 315) {
    northSeason = '冬季';
    southSeason = '夏季';
  }

  let sunDirectLabel = '直射赤道 (0°)';
  if (state.tiltDeg < 2) {
    sunDirectLabel = '全年直射赤道 (0°)';
  } else if (seasonalSin > 0.2) {
    sunDirectLabel = `直射北纬 ${Math.abs(astro.declinationDeg).toFixed(1)}°`;
  } else if (seasonalSin < -0.2) {
    sunDirectLabel = `直射南纬 ${Math.abs(astro.declinationDeg).toFixed(1)}°`;
  }

  let seasonTip = '';
  if (state.tiltDeg < 2) {
    seasonTip = `哇！把地轴摆正成 0° 后，太阳全年都只直射赤道，${city.name}再也没有春夏秋冬，每天白天永远都是 12 小时啦！`;
  } else if (state.tiltDeg > 33) {
    seasonTip = `现在地轴倾角高达 ${state.tiltDeg.toFixed(1)}°！${city.name}夏天会极端酷热、冬天会极度寒冷，可见地球真实的 23.5° 倾角多么神奇！`;
  } else if (deg >= 45 && deg < 135) {
    seasonTip = `现在是北半球夏季！太阳高度角高达 ${astro.noonElevationDeg}°，${city.name}白昼约 ${astro.daylightHours} 小时（日出 ${sunriseText}，日落 ${sunsetText}）。${city.funFact}`;
  } else if (deg >= 225 && deg < 315) {
    seasonTip = `现在是北半球冬季！阳光斜射北半球（${city.name}正午太阳高度降至 ${astro.noonElevationDeg}°），白昼缩短至 ${astro.daylightHours} 小时，而南半球澳洲正值盛夏！`;
  } else {
    seasonTip = `现在太阳直射赤道附近，${city.name}昼夜几乎平分（白昼约 ${astro.daylightHours} 小时），气候宜人。${city.funFact}`;
  }

  return {
    city,
    timePhase,
    beijingTimeText,
    localSolarHour,
    localSolarText,
    dayNightTip,
    monthLabel,
    solarTerm,
    northSeason,
    southSeason,
    cityTempC: astro.estimatedTempC,
    cityDaylightHours: astro.daylightHours,
    noonElevationDeg: astro.noonElevationDeg,
    sunriseText,
    sunsetText,
    sunDirectLabel,
    seasonTip,
  };
}

function getEarth3DRenderer(): Earth3DRenderer {
  return getSharedEarth3DRenderer();
}

/**
 * Interactive 60fps 3D HTML5 Canvas simulator for Earth Day/Night & Four Seasons.
 */
export class EarthLabController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private earth3D: Earth3DRenderer;
  private state: EarthLabState;
  private onStateTick: (state: EarthLabState) => void;
  private rafId: number | null = null;
  private gate: VisibilityGate | null = null;
  private lastFrameMs = 0;
  private lastUiSyncMs = 0;
  private width = 0;
  private height = 0;
  private dragging = false;
  private dragStartX = 0;
  private dragStartHour = 0;
  private lastDragX = 0;
  private lastOrbitDeg = 0;
  /** Post-drag momentum (hour or orbitDeg per frame), aligned with world globe. */
  private dragVel = 0;
  private reducedMotion = false;
  private cloudAngle = 0;

  private orbitCenterX = 0;
  private orbitCenterY = 0;
  private orbitRx = 140;
  private orbitRy = 76;
  private resizeObserver: ResizeObserver | null = null;
  private cities: readonly ChinaCity[];

  constructor(
    canvas: HTMLCanvasElement,
    initialState: EarthLabState,
    onStateTick: (state: EarthLabState) => void,
    cities: readonly ChinaCity[],
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.earth3D = getEarth3DRenderer();
    this.state = { ...initialState };
    this.onStateTick = onStateTick;
    this.cities = cities;

    this.resize();
    window.addEventListener('resize', this.resize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.gate = new VisibilityGate(this.canvas, (active) => {
      if (active) this.start();
      else this.stopLoop();
    });
    this.start();
  }

  setState(next: EarthLabState): void {
    this.state = { ...next };
    this.draw(performance.now());
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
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
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(280, rect.width || 640);
    this.height = Math.max(250, rect.height || 380);
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.draw(performance.now());
  };

  private getCanvasPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.dragging = true;
    const pt = this.getCanvasPoint(e);
    this.dragStartX = pt.x;
    this.dragStartHour = this.state.hour;
    this.lastDragX = pt.x;
    this.lastOrbitDeg = this.state.orbitDeg;
    this.dragVel = 0;
    this.canvas.setPointerCapture?.(e.pointerId);

    if (this.state.mode === 'seasons') {
      this.updateOrbitFromPoint(pt.x, pt.y);
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const pt = this.getCanvasPoint(e);
    if (this.state.mode === 'daynight') {
      const dx = pt.x - this.dragStartX;
      // Drag right -> spin West-to-East (advance time!)
      const nextHour = (((this.dragStartHour + dx * 0.065) % 24) + 24) % 24;
      this.dragVel = (pt.x - this.lastDragX) * 0.065 * 0.45;
      this.state = { ...this.state, hour: nextHour, playing: false };
      this.onStateTick({ ...this.state });
    } else {
      this.updateOrbitFromPoint(pt.x, pt.y);
      let delta = this.state.orbitDeg - this.lastOrbitDeg;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      this.dragVel = delta * 0.45;
      this.lastOrbitDeg = this.state.orbitDeg;
    }
    this.lastDragX = pt.x;
  };

  private handlePointerUp = (): void => {
    this.dragging = false;
  };

  private updateOrbitFromPoint(x: number, y: number): void {
    const nx = (x - this.orbitCenterX) / Math.max(1, this.orbitRx);
    const ny = (y - this.orbitCenterY) / Math.max(1, this.orbitRy);
    // 0° = front/bottom (Spring), 90° = left (Summer), 180° = back/top (Autumn), 270° = right (Winter)
    const rad = Math.atan2(-nx, ny);
    const deg = ((rad * 180) / Math.PI + 360) % 360;
    this.state = { ...this.state, orbitDeg: deg, playing: false };
    this.onStateTick({ ...this.state });
  }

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
      const dt = Math.min(0.06, Math.max(0, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      if (!this.reducedMotion) {
        this.cloudAngle = (this.cloudAngle + dt * 0.08) % (Math.PI * 2);
      }

      if (this.state.playing && !this.dragging && !this.reducedMotion) {
        if (this.state.mode === 'daynight') {
          this.state.hour = (this.state.hour + dt * EARTH_DAY_HOURS_PER_SEC * this.state.speed) % 24;
        } else {
          this.state.orbitDeg = (this.state.orbitDeg + dt * EARTH_YEAR_DEG_PER_SEC * this.state.speed) % 360;
        }

        if (now - this.lastUiSyncMs >= 90) {
          this.lastUiSyncMs = now;
          this.onStateTick({ ...this.state });
        }
      }

      // Post-drag momentum, same decay as the world globe (0.91/frame).
      if (!this.dragging && !this.state.playing && !this.reducedMotion && Math.abs(this.dragVel) > 0.0005) {
        if (this.state.mode === 'daynight') {
          this.state.hour = (((this.state.hour + this.dragVel) % 24) + 24) % 24;
        } else {
          this.state.orbitDeg = (((this.state.orbitDeg + this.dragVel) % 360) + 360) % 360;
        }
        this.dragVel *= 0.91;
        if (now - this.lastUiSyncMs >= 90) {
          this.lastUiSyncMs = now;
          this.onStateTick({ ...this.state });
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

    ctx.clearRect(0, 0, this.width, this.height);

    // Deep cosmic space backdrop with subtle Milky Way nebula tint
    const bg = ctx.createRadialGradient(
      this.width * 0.65,
      this.height * 0.45,
      20,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.85,
    );
    bg.addColorStop(0, '#141d52');
    bg.addColorStop(0.55, '#0b1134');
    bg.addColorStop(1, '#05081b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Rich multi-depth twinkling starfield
    for (let i = 0; i < 60; i++) {
      const sx = (((i * 197 + 31) % 1000) / 1000) * this.width;
      const sy = (((i * 353 + 79) % 1000) / 1000) * this.height;
      const alpha = 0.22 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.002 + i * 1.9));
      ctx.fillStyle =
        i % 5 === 0
          ? `rgba(253, 224, 71, ${alpha})`
          : i % 3 === 0
            ? `rgba(186, 230, 253, ${alpha})`
            : `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 7 === 0 ? 1.8 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.state.mode === 'daynight') {
      this.drawDayNightScene(ctx, now);
    } else {
      this.drawSeasonsScene(ctx, now);
    }
  }

  /**
   * Realistic glowing 3D Sun sphere with volumetric corona & subtle solar flare shimmer.
   */
  private drawRealisticSun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, now: number): void {
    // Wide volumetric golden-amber corona
    const outer = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.1);
    outer.addColorStop(0, 'rgba(255, 245, 180, 0.88)');
    outer.addColorStop(0.28, 'rgba(251, 191, 36, 0.45)');
    outer.addColorStop(0.6, 'rgba(249, 115, 22, 0.14)');
    outer.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Soft rotating coronal prominence rays
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(now * 0.00025);
    const rays = 16;
    for (let i = 0; i < rays; i++) {
      ctx.rotate((Math.PI * 2) / rays);
      const len = r * (1.28 + 0.12 * Math.sin(now * 0.003 + i * 2));
      const g = ctx.createLinearGradient(r * 0.85, 0, len, 0);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(r * 0.85, -r * 0.12);
      ctx.lineTo(len, 0);
      ctx.lineTo(r * 0.85, r * 0.12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3D photosphere limb darkening gradient
    const core = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.08, x, y, r);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.35, '#fef08a');
    core.addColorStop(0.72, '#fb923c');
    core.addColorStop(1, '#dc2626');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws a crisp 3D pulsing beacon pin for the selected Chinese city (default: 深圳)
   * directly on the 3D Earth surface!
   */
  private drawCityPin3D(
    ctx: CanvasRenderingContext2D,
    city: ChinaCity,
    proj: { x: number; y: number; z: number; visible: boolean },
    earthCx: number,
    earthCy: number,
    now: number,
    compactLabel = false,
  ): void {
    const pulse = (now % 1600) / 1600;

    if (!proj.visible) {
      // Subtle translucent back-side tracker so kids never lose track of their city!
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!compactLabel) {
        ctx.fillStyle = '#fecdd3';
        ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${city.name}(背面)`, proj.x, proj.y - 12);
      }
      ctx.restore();
      return;
    }

    // Normal outward direction for 3D pin stem
    const dx = proj.x - earthCx;
    const dy = proj.y - earthCy;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;

    ctx.save();
    // Expanding radar ring on Earth surface
    ctx.strokeStyle = `rgba(251, 113, 133, ${1 - pulse})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, 5 + pulse * 14, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing surface anchor dot
    ctx.fillStyle = '#fb7185';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3D outward stem + floating city tag pill
    const stemLen = compactLabel ? 14 : 22;
    const tipX = proj.x + ux * stemLen;
    const tipY = proj.y + uy * stemLen - (compactLabel ? 6 : 10);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(proj.x, proj.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    const labelText = compactLabel ? city.name : `中国·${city.name}`;
    ctx.font = '900 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    const textW = ctx.measureText(labelText).width;
    const pillW = textW + 16;
    const pillH = compactLabel ? 20 : 23;
    // Clamp the pill inside the canvas so it is never clipped at the edges.
    const pillX = Math.max(6, Math.min(this.width - pillW - 6, tipX - pillW * 0.5));
    const pillY = Math.max(6, tipY - pillH - 2);

    ctx.fillStyle = 'rgba(225, 29, 72, 0.92)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = 'rgba(251, 113, 133, 0.8)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, pillX + pillW * 0.5, pillY + pillH * 0.5 + 0.5);
    ctx.restore();
  }

  private drawDayNightScene(ctx: CanvasRenderingContext2D, now: number): void {
    const w = this.width;
    const h = this.height;
    const compact = w < 500;
    const city = this.cities.find((item) => item.id === this.state.cityId) ?? this.cities[0]!;

    // Sun on the RIGHT so West->East spin moves cities Left(Night) -> Front(Sunrise!) -> Right(Noon!)
    const sunX = w - (compact ? 38 : Math.min(130, w * 0.11));
    const sunY = h * 0.48;
    const sunR = compact ? 38 : Math.min(82, Math.max(52, h * 0.14));

    const earthX = w * 0.42;
    const earthY = h * 0.49;
    const earthR = Math.min(h * 0.34, w * (compact ? 0.28 : 0.24));

    // Parallel sunlight rays streaming right -> left toward Earth
    if (this.state.showRays) {
      ctx.save();
      const rayCount = 7;
      for (let i = 0; i < rayCount; i++) {
        const frac = (i / (rayCount - 1)) * 2 - 1;
        const ry = earthY + frac * earthR * 0.92;
        const grad = ctx.createLinearGradient(sunX - sunR, ry, earthX + earthR * 0.1, ry);
        grad.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
        grad.addColorStop(0.8, 'rgba(253, 224, 71, 0.24)');
        grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([11, 7]);
        ctx.lineDashOffset = now * 0.045;
        ctx.beginPath();
        ctx.moveTo(sunX - sunR * 0.85, ry);
        ctx.lineTo(earthX + earthR * 0.05, ry);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Realistic glowing 3D Sun
    this.drawRealisticSun(ctx, sunX, sunY, sunR, now);

    // Calculate true spinRad from Beijing Time (120°E meridian):
    // When BJT = 06:00, 120°E faces Front (+Z); at BJT = 12:00, 120°E faces Right (+X, toward Sun!)
    const tiltRad = (this.state.tiltDeg * Math.PI) / 180;
    const bjtMeridianRad = (120 * Math.PI) / 180;
    const spinRad = bjtMeridianRad - ((this.state.hour - 6) / 24) * Math.PI * 2;
    const sunDir: Vec3 = { x: 0.96, y: -0.06, z: 0.26 };

    // Draw back half of Earth axis behind globe
    if (this.state.showGuides) {
      ctx.save();
      ctx.translate(earthX, earthY);
      ctx.rotate(tiltRad * 0.45);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(0, -earthR * 1.24);
      ctx.lineTo(0, earthR * 1.24);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#bae6fd';
      ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('北极 N', 0, -earthR * 1.29);
      ctx.restore();
    }

    // Render photorealistic 3D Blue Marble Earth!
    const sphereOpts = {
      cx: earthX,
      cy: earthY,
      radius: earthR,
      tiltRad: tiltRad * 0.45,
      spinRad,
      sunDir,
      cloudOffsetRad: this.cloudAngle,
      bufferSize: compact ? 220 : w > 960 ? 340 : 276,
    };
    this.earth3D.drawSphere(ctx, sphereOpts);

    // Draw 3D Curved Equator & West->East rotation arc guide
    if (this.state.showGuides) {
      ctx.save();
      // Day/night labels sit below the globe on dark pills: they used to
      // overlap the 北极 N axis label above the globe on narrow screens.
      ctx.font = '900 12px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      const labelY = Math.min(h - 30, earthY + earthR + 18);
      const drawSideLabel = (text: string, centerX: number, color: string) => {
        const tw = ctx.measureText(text).width;
        const pw = tw + 16;
        const px = Math.max(6, Math.min(w - pw - 6, centerX - pw / 2));
        ctx.fillStyle = 'rgba(10, 15, 44, 0.78)';
        ctx.beginPath();
        ctx.roundRect(px, labelY - 11, pw, 22, 999);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.fillText(text, px + pw / 2, labelY + 4);
      };
      drawSideLabel('黑夜（背阳面）', earthX - earthR * 0.68, '#a5b4fc');
      drawSideLabel('白天（向阳面）', earthX + earthR * 0.68, '#fde047');

      // Curved rotation direction arrow (West -> East)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(earthX, earthY + earthR * 0.42, earthR * 0.72, earthR * 0.16, tiltRad * 0.45, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.restore();
    }

    // Exact 3D Pin for the selected Chinese City (Default: 深圳 22.54°N, 114.06°E)!
    const cityProj = this.earth3D.projectLatLon(city.lat, city.lon, sphereOpts);
    this.drawCityPin3D(ctx, city, cityProj, earthX, earthY, now, compact);

    // Bottom interaction cue (font shrinks to fit, never clipped)
    ctx.fillStyle = 'rgba(203, 213, 245, 0.8)';
    const hint = `左右拖动地球 · 看「${city.name}」穿过晨昏线`;
    fitCanvasFont(ctx, hint, w - 20, 700, 12);
    ctx.textAlign = 'center';
    ctx.fillText(hint, w * 0.5, h - 11);
  }

  private drawSeasonsScene(ctx: CanvasRenderingContext2D, now: number): void {
    const w = this.width;
    const h = this.height;
    const compact = w < 560;
    const city = this.cities.find((item) => item.id === this.state.cityId) ?? this.cities[0]!;

    const orbitAreaW = compact ? w : w * 0.65;
    const cx = orbitAreaW * 0.5;
    const cy = h * 0.49;
    const rx = Math.min(orbitAreaW * 0.38, Math.max(178, orbitAreaW * 0.36));
    const ry = Math.min(h * 0.27, Math.max(90, h * 0.25));

    this.orbitCenterX = cx;
    this.orbitCenterY = cy;
    this.orbitRx = rx;
    this.orbitRy = ry;

    // Polaris star in upper-right indicating constant parallel North Pole axis
    ctx.fillStyle = '#fde047';
    ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('北极星（地轴永远指向它）', orbitAreaW - (compact ? 92 : 96), 24);

    // 3D Perspective Orbit Ring (back half dimmer, front half brighter!)
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.58)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    // 4 Season Stations
    const stations = [
      { deg: 0, label: '春分 3月', dx: 0, dy: 28 },
      { deg: 90, label: '夏至 6月', dx: -4, dy: -32 },
      { deg: 180, label: '秋分 9月', dx: 0, dy: -22 },
      { deg: 270, label: '冬至 12月', dx: 4, dy: -32 },
    ];
    for (const st of stations) {
      const r = (st.deg * Math.PI) / 180;
      const sx = cx - Math.sin(r) * rx;
      const sy = cy + Math.cos(r) * ry;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.65)';
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.label, sx + st.dx, sy + st.dy);
    }

    // Orbiting Earth 3D coordinates & perspective scale
    const orbitRad = (this.state.orbitDeg * Math.PI) / 180;
    const ex = cx - Math.sin(orbitRad) * rx;
    const ey = cy + Math.cos(orbitRad) * ry;
    // Depth zDepth: +1 in front (Spring), -1 behind Sun (Autumn)
    const zDepth = Math.cos(orbitRad);
    const depthScale = 0.84 + (zDepth + 1) * 0.5 * 0.34; // 0.84x .. 1.18x
    const er = (compact ? 21 : Math.min(40, Math.max(25, h * 0.068))) * depthScale;

    const tiltRad = (this.state.tiltDeg * Math.PI) / 180;

    // 3D Sun direction vector from orbiting Earth toward the center Sun!
    const sunDirFromEarth: Vec3 = {
      x: Math.sin(orbitRad),
      y: -0.06,
      z: -Math.cos(orbitRad),
    };

    const drawOrbitingEarth = () => {
      if (this.state.showRays) {
        ctx.save();
        const grad = ctx.createLinearGradient(cx, cy, ex, ey);
        grad.addColorStop(0, 'rgba(253, 224, 71, 0.62)');
        grad.addColorStop(1, 'rgba(253, 224, 71, 0.14)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 4 * depthScale;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }

      // Orbiting 3D Earth (always facing China slightly toward front so kids recognize it).
      // Decreasing spinRad = prograde west -> east spin (screen-right is east in this renderer).
      const orbOpts = {
        cx: ex,
        cy: ey,
        radius: er,
        tiltRad,
        spinRad: ((city.lon - 20) * Math.PI) / 180 - now * 0.0007,
        sunDir: sunDirFromEarth,
        cloudOffsetRad: this.cloudAngle,
        bufferSize: 128,
      };
      this.earth3D.drawSphere(ctx, orbOpts);

      if (this.state.showGuides) {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(tiltRad);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -er * 1.48);
        ctx.lineTo(0, er * 1.48);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, -er * 1.48, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    // Painter's Algorithm: proper 3D depth occlusion with the Sun!
    if (zDepth < 0) {
      drawOrbitingEarth();
      this.drawRealisticSun(ctx, cx, cy, compact ? 26 : Math.min(54, Math.max(34, h * 0.095)), now);
    } else {
      this.drawRealisticSun(ctx, cx, cy, compact ? 26 : Math.min(54, Math.max(34, h * 0.095)), now);
      drawOrbitingEarth();
    }

    // 3D Magnified Sunlight Angle Globe showing China & Selected City!
    if (!compact) {
      this.draw3DSunlightZoomLens(ctx, orbitAreaW + 8, 16, w - orbitAreaW - 22, h - 32, orbitRad, tiltRad, city, now);
    }

    ctx.fillStyle = 'rgba(203, 213, 245, 0.8)';
    const hint = `拖动地球公转 · 看阳光照「${city.name}」`;
    fitCanvasFont(ctx, hint, orbitAreaW - 20, 700, 12);
    ctx.textAlign = 'center';
    ctx.fillText(hint, orbitAreaW * 0.5, h - 10);
  }

  /**
   * 3D Blue Marble Zoom Lens showing real tilted 3D Earth with China & selected city
   * illuminated by parallel golden Sun beams from the right!
   */
  private draw3DSunlightZoomLens(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    orbitRad: number,
    tiltRad: number,
    city: ChinaCity,
    now: number,
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(14, 21, 58, 0.88)';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#bae6fd';
    ctx.font = '900 13px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${city.name}阳光直射放大镜`, x + w * 0.5, y + 23);

    // Sun rays enter from the RIGHT in this zoom lens!
    // Summer Solstice (sin = +1): North Pole tilts RIGHT (+tiltRad) TOWARD Sun!
    // Winter Solstice (sin = -1): North Pole tilts LEFT (-tiltRad) AWAY from Sun!
    const effectiveTilt = Math.sin(orbitRad) * tiltRad;
    const ecx = x + w * 0.42;
    const ecy = y + h * 0.5;
    const er = Math.min(w * 0.27, h * 0.25);

    // Incoming parallel golden rays from the right
    [-0.56, 0, 0.56].forEach((offset) => {
      const ry = ecy + offset * er;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + w - 12, ry);
      ctx.lineTo(ecx + er * 1.04, ry);
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(ecx + er * 1.0, ry);
      ctx.lineTo(ecx + er * 1.15, ry - 4.5);
      ctx.lineTo(ecx + er * 1.15, ry + 4.5);
      ctx.closePath();
      ctx.fill();
    });

    // Render 3D Earth zoomed onto China/selected city facing sunlit front-right!
    const zoomOpts = {
      cx: ecx,
      cy: ecy,
      radius: er,
      tiltRad: effectiveTilt,
      spinRad: ((city.lon - 38) * Math.PI) / 180, // puts city cleanly on front-right sunlit side!
      sunDir: { x: 0.96, y: 0, z: 0.28 },
      cloudOffsetRad: this.cloudAngle,
      bufferSize: 196,
    };
    this.earth3D.drawSphere(ctx, zoomOpts);

    // Axis + Equator overlay on 3D zoom globe
    ctx.save();
    ctx.translate(ecx, ecy);
    ctx.rotate(effectiveTilt);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, -er * 1.32);
    ctx.lineTo(0, er * 1.32);
    ctx.stroke();
    ctx.setLineDash([]);

    // Equator arc
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-er, 0);
    ctx.lineTo(er, 0);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('北极', 0, -er * 1.42);
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('南极', 0, er * 1.48);
    ctx.restore();

    // Exact 3D city beacon on the zoomed globe!
    const cityProj = this.earth3D.projectLatLon(city.lat, city.lon, zoomOpts);
    this.drawCityPin3D(ctx, city, cityProj, ecx, ecy, now, true);

    const info = deriveEarthInfo(this.state, this.cities);
    ctx.fillStyle = '#fde047';
    ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(info.sunDirectLabel, x + w * 0.5, y + h - 30);
    ctx.fillStyle = '#cbd5f5';
    ctx.font = '700 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(
      `正午太阳高度 ${info.noonElevationDeg}° · 倾角 ${this.state.tiltDeg.toFixed(1)}°`,
      x + w * 0.5,
      y + h - 12,
    );
    ctx.restore();
  }
}
