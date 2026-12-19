import { VisibilityGate } from './visibilityGate';

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  tint: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const STAR_TINTS = ['#ffffff', '#bae6fd', '#fde68a', '#e9d5ff', '#fbcfe8'];

export class StarfieldCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private stars: Star[] = [];
  private shootingStars: ShootingStar[] = [];
  private rafId: number | null = null;
  private gate: VisibilityGate | null = null;
  private reducedMotion = false;
  private eyeCareMode = false;
  private width = 0;
  private height = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', this.resize);
    this.gate = new VisibilityGate(this.canvas, (active) => {
      if (active) this.syncLoop();
      else this.stop();
    });
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    this.syncLoop();
  }

  setEyeCareMode(enabled: boolean): void {
    if (this.eyeCareMode === enabled) return;
    this.eyeCareMode = enabled;
    this.syncLoop();
  }

  private syncLoop(): void {
    if (this.reducedMotion || this.eyeCareMode) {
      this.stop();
      this.drawFrame(0);
    } else if (this.rafId === null) {
      this.start();
    }
  }

  private resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const starCount = Math.min(130, Math.max(55, Math.floor((this.width * this.height) / 11000)));
    this.stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r: 0.8 + Math.random() * 2.1,
      baseAlpha: 0.3 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      speed: 0.001 + Math.random() * 0.0025,
      tint: STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)]!,
    }));

    if (this.reducedMotion) {
      this.drawFrame(0);
    }
  };

  start(): void {
    if (this.reducedMotion || this.rafId !== null || (this.gate && !this.gate.active)) return;
    const loop = (time: number) => {
      this.drawFrame(time);
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  stop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy(): void {
    this.stop();
    this.gate?.destroy();
    this.gate = null;
    window.removeEventListener('resize', this.resize);
  }

  private drawFrame(time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);

    // Calm static soft-sage warm decorative dots in Eye-Care Mode (zero flashing!)
    if (this.eyeCareMode) {
      const drawSoftCloud = (cx: number, cy: number, radius: number, color: string) => {
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      };
      drawSoftCloud(this.width * 0.18, this.height * 0.22, 300, 'rgba(134, 189, 146, 0.22)');
      drawSoftCloud(this.width * 0.82, this.height * 0.3, 300, 'rgba(232, 206, 152, 0.22)');
      drawSoftCloud(this.width * 0.5, this.height * 0.85, 340, 'rgba(147, 197, 184, 0.18)');

      for (const s of this.stars) {
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#5a7d66';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }

    // Subtle pastel cosmic nebula clouds
    const drawCloud = (cx: number, cy: number, radius: number, color: string) => {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    drawCloud(this.width * 0.16, this.height * 0.2, 280, 'rgba(99, 102, 241, 0.16)');
    drawCloud(this.width * 0.84, this.height * 0.28, 300, 'rgba(236, 72, 153, 0.12)');
    drawCloud(this.width * 0.52, this.height * 0.86, 340, 'rgba(56, 189, 248, 0.13)');

    // Twinkling stars
    for (const s of this.stars) {
      const twinkle = this.reducedMotion
        ? 1
        : 0.55 + 0.45 * Math.sin(time * s.speed + s.phase);
      ctx.globalAlpha = s.baseAlpha * twinkle;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Occasional cartoon shooting star
    if (!this.reducedMotion && Math.random() < 0.008 && this.shootingStars.length < 2) {
      this.shootingStars.push({
        x: Math.random() * this.width * 0.8 + this.width * 0.1,
        y: Math.random() * this.height * 0.35,
        vx: 7 + Math.random() * 5,
        vy: 3.5 + Math.random() * 3,
        life: 0,
        maxLife: 34 + Math.random() * 20,
      });
    }

    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const st = this.shootingStars[i]!;
      st.x += st.vx;
      st.y += st.vy;
      st.life += 1;
      const alpha = Math.max(0, 1 - st.life / st.maxLife);
      const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 8, st.y - st.vy * 8);
      grad.addColorStop(0, `rgba(253, 224, 71, ${alpha})`);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x - st.vx * 8, st.y - st.vy * 8);
      ctx.stroke();

      if (st.life >= st.maxLife) {
        this.shootingStars.splice(i, 1);
      }
    }
  }
}
