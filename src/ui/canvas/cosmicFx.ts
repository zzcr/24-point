import { formatOperatorSymbol, type Operator } from '../../core/math/fraction';

export interface Point {
  x: number;
  y: number;
}

export interface FusionAnimationParams {
  from: Point;
  to: Point;
  opOrigin: Point;
  op: Operator;
  equationText: string;
  isSolved24: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  shape: 'star' | 'circle' | 'diamond' | 'slash';
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
  style: 'ring' | 'starburst' | 'slash' | 'prism';
  angle: number;
}

interface EnergyBeam {
  from: Point;
  ctrl: Point;
  to: Point;
  color: string;
  secondaryColor: string;
  life: number;
  maxLife: number;
  width: number;
}

interface FloatingLabel {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  glowColor: string;
  scale: number;
  life: number;
  maxLife: number;
}

const OP_PALETTES: Record<
  Operator,
  { primary: string; secondary: string; sparks: string[]; style: Shockwave['style'] }
> = {
  '+': {
    primary: '#34d399',
    secondary: '#fde047',
    sparks: ['#34d399', '#6ee7b7', '#fde047', '#ffffff'],
    style: 'ring',
  },
  '-': {
    primary: '#38bdf8',
    secondary: '#a5f3fc',
    sparks: ['#38bdf8', '#7dd3fc', '#e0f2fe', '#818cf8'],
    style: 'slash',
  },
  '*': {
    primary: '#f472b6',
    secondary: '#c084fc',
    sparks: ['#f472b6', '#c084fc', '#fde047', '#ffffff'],
    style: 'starburst',
  },
  '/': {
    primary: '#fbbf24',
    secondary: '#a78bfa',
    sparks: ['#fbbf24', '#fb923c', '#a78bfa', '#ffffff'],
    style: 'prism',
  },
};

const CELEBRATION_COLORS = ['#fde047', '#38bdf8', '#f472b6', '#34d399', '#a78bfa', '#fb923c'];

export function getOperatorPalette(op: Operator) {
  return OP_PALETTES[op];
}

export class CosmicFxCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private beams: EnergyBeam[] = [];
  private labels: FloatingLabel[] = [];
  private rafId: number | null = null;
  private reducedMotion = false;
  private eyeCareMode = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  setEyeCareMode(enabled: boolean): void {
    this.eyeCareMode = enabled;
  }

  private resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  private ensureRunning(): void {
    if (this.rafId === null) {
      this.rafId = window.requestAnimationFrame(this.animate);
    }
  }

  /**
   * Subtle stardust ripple when tapping a card or operator orb.
   */
  playTapSpark(pt: Point, color = '#38bdf8'): void {
    if (this.reducedMotion) return;
    this.shockwaves.push({
      x: pt.x,
      y: pt.y,
      radius: 12,
      maxRadius: 56,
      color,
      lineWidth: 3,
      life: 0,
      maxLife: 18,
      style: 'ring',
      angle: 0,
    });
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
      const spd = 2.2 + Math.random() * 3;
      this.particles.push({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 3,
        rotation: a,
        vRot: 0.15,
        color: i % 2 === 0 ? color : '#ffffff',
        shape: 'star',
        life: 0,
        maxLife: 22 + Math.random() * 10,
        gravity: 0.03,
        drag: 0.94,
      });
    }
    this.ensureRunning();
  }

  /**
   * Launch curved plasma trail from Card A -> Card B and operator energy laser.
   */
  playFusionBeam(from: Point, to: Point, opOrigin: Point, op: Operator): void {
    if (this.reducedMotion) return;
    const pal = OP_PALETTES[op];
    const midX = (from.x + to.x) * 0.5;
    const midY = Math.min(from.y, to.y) - 65;

    // Curved arc beam between cards
    this.beams.push({
      from,
      ctrl: { x: midX, y: midY },
      to,
      color: pal.primary,
      secondaryColor: pal.secondary,
      life: 0,
      maxLife: 22,
      width: 7,
    });

    // Straight-ish energy feed beam from Operator Orb to target
    this.beams.push({
      from: opOrigin,
      ctrl: {
        x: (opOrigin.x + to.x) * 0.5,
        y: (opOrigin.y + to.y) * 0.5 + 12,
      },
      to,
      color: pal.secondary,
      secondaryColor: '#ffffff',
      life: 0,
      maxLife: 18,
      width: 4.5,
    });

    // Emit stardust along the flight curve
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const inv = 1 - t;
      const x = inv * inv * from.x + 2 * inv * t * midX + t * t * to.x;
      const y = inv * inv * from.y + 2 * inv * t * midY + t * t * to.y;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 1.8,
        vy: (Math.random() - 0.5) * 1.8 - 0.6,
        size: 3 + Math.random() * 4,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.2,
        color: pal.sparks[i % pal.sparks.length]!,
        shape: i % 2 === 0 ? 'star' : 'circle',
        life: 0,
        maxLife: 24 + Math.random() * 14,
        gravity: 0.02,
        drag: 0.95,
      });
    }

    this.ensureRunning();
  }

  /**
   * High-impact elemental burst right when two cards fuse into the result card!
   */
  playFusionImpact(params: FusionAnimationParams): void {
    if (this.reducedMotion) return;
    const { to, op, equationText, isSolved24 } = params;
    const pal = OP_PALETTES[op];

    // Primary operator-specific shockwave
    this.shockwaves.push({
      x: to.x,
      y: to.y,
      radius: 18,
      maxRadius: isSolved24 ? 210 : 125,
      color: isSolved24 ? '#fde047' : pal.primary,
      lineWidth: isSolved24 ? 7 : 5,
      life: 0,
      maxLife: isSolved24 ? 34 : 26,
      style: pal.style,
      angle: Math.random() * Math.PI,
    });

    // Secondary glowing inner ring
    this.shockwaves.push({
      x: to.x,
      y: to.y,
      radius: 8,
      maxRadius: isSolved24 ? 145 : 82,
      color: pal.secondary,
      lineWidth: 3.5,
      life: 0,
      maxLife: 20,
      style: 'ring',
      angle: 0,
    });

    // Elemental particle explosion
    const sparkCount = isSolved24 ? 54 : 30;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.35;
      const speed = (isSolved24 ? 4.5 : 3.2) + Math.random() * (isSolved24 ? 7 : 5.2);
      const shape: Particle['shape'] =
        op === '-'
          ? i % 2 === 0
            ? 'slash'
            : 'diamond'
          : op === '/'
            ? 'diamond'
            : i % 3 === 0
              ? 'star'
              : 'circle';

      this.particles.push({
        x: to.x,
        y: to.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (isSolved24 ? 1.5 : 0.6),
        size: (isSolved24 ? 6 : 4.5) + Math.random() * 5,
        rotation: angle,
        vRot: (Math.random() - 0.5) * 0.28,
        color: isSolved24
          ? CELEBRATION_COLORS[i % CELEBRATION_COLORS.length]!
          : pal.sparks[i % pal.sparks.length]!,
        shape,
        life: 0,
        maxLife: (isSolved24 ? 48 : 32) + Math.random() * 18,
        gravity: op === '*' ? 0.04 : 0.09,
        drag: 0.94,
      });
    }

    // Floating holographic equation pop!
    this.labels.push({
      x: to.x,
      y: to.y - 24,
      vy: -1.45,
      text: isSolved24 ? `✨ ${equationText} ✨` : equationText,
      color: '#ffffff',
      glowColor: isSolved24 ? '#f59e0b' : pal.primary,
      scale: isSolved24 ? 1.32 : 1.05,
      life: 0,
      maxLife: isSolved24 ? 68 : 46,
    });

    // Operator glyph burst echo
    this.labels.push({
      x: to.x,
      y: to.y + 4,
      vy: -0.6,
      text: formatOperatorSymbol(op),
      color: pal.secondary,
      glowColor: pal.primary,
      scale: 1.8,
      life: 0,
      maxLife: 20,
    });

    this.ensureRunning();
  }

  /**
   * Rewind sparkle swirl for Undo.
   */
  playUndoSwirl(pt: Point): void {
    if (this.reducedMotion) return;
    this.shockwaves.push({
      x: pt.x,
      y: pt.y,
      radius: 75,
      maxRadius: 12,
      color: '#93c5fd',
      lineWidth: 3.5,
      life: 0,
      maxLife: 18,
      style: 'ring',
      angle: 0,
    });
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14;
      const dist = 54;
      this.particles.push({
        x: pt.x + Math.cos(a) * dist,
        y: pt.y + Math.sin(a) * dist,
        vx: -Math.cos(a) * 3.1,
        vy: -Math.sin(a) * 3.1,
        size: 4,
        rotation: a,
        vRot: -0.25,
        color: i % 2 === 0 ? '#7dd3fc' : '#c4b5fd',
        shape: 'star',
        life: 0,
        maxLife: 20,
        gravity: 0,
        drag: 0.96,
      });
    }
    this.ensureRunning();
  }

  /**
   * Fullscreen victory celebration confetti & cosmic fireworks.
   */
  burst(intensity: 'small' | 'big'): void {
    if (this.reducedMotion) return;
    const count = intensity === 'big' ? 95 : 42;
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * (intensity === 'big' ? 0.34 : 0.45);

    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 20,
      maxRadius: intensity === 'big' ? 320 : 190,
      color: '#fde047',
      lineWidth: 5,
      life: 0,
      maxLife: 34,
      style: 'starburst',
      angle: 0,
    });

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = (intensity === 'big' ? 4.8 : 3.4) + Math.random() * 6.8;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 90,
        y: cy + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.4,
        size: 6 + Math.random() * 6,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        color: CELEBRATION_COLORS[Math.floor(Math.random() * CELEBRATION_COLORS.length)]!,
        shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'diamond' : 'circle',
        life: 0,
        maxLife: 56 + Math.random() * 34,
        gravity: 0.15,
        drag: 0.985,
      });
    }

    this.ensureRunning();
  }

  private drawStar(ctx: CanvasRenderingContext2D, r: number): void {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const outerA = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const innerA = outerA + Math.PI / 5;
      const ox = Math.cos(outerA) * r;
      const oy = Math.sin(outerA) * r;
      const ix = Math.cos(innerA) * (r * 0.44);
      const iy = Math.sin(innerA) * (r * 0.44);
      if (i === 0) ctx.moveTo(ox, oy);
      else ctx.lineTo(ox, oy);
      ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fill();
  }

  private drawShockwave(ctx: CanvasRenderingContext2D, sw: Shockwave): void {
    const t = sw.life / sw.maxLife;
    const ease = 1 - Math.pow(1 - t, 3);
    const currentR = sw.radius + (sw.maxRadius - sw.radius) * ease;
    const alpha = Math.max(0, 1 - t) * (this.eyeCareMode ? 0.42 : 0.72);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = Math.max(1, sw.lineWidth * (1 - t * 0.7));
    ctx.shadowColor = sw.color;
    ctx.shadowBlur = this.eyeCareMode ? 4 : 10;
    ctx.translate(sw.x, sw.y);

    if (sw.style === 'ring') {
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, currentR), 0, Math.PI * 2);
      ctx.stroke();
    } else if (sw.style === 'slash') {
      // Twin crisp laser slashes + ring
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, currentR * 0.85), 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(-0.45);
      ctx.lineWidth = Math.max(2, sw.lineWidth * 1.4 * (1 - t));
      ctx.beginPath();
      ctx.moveTo(-currentR * 1.25, 0);
      ctx.lineTo(currentR * 1.25, 0);
      ctx.stroke();
    } else if (sw.style === 'starburst') {
      ctx.rotate(sw.angle + t * 0.8);
      const rays = 8;
      ctx.beginPath();
      for (let i = 0; i < rays * 2; i++) {
        const a = (Math.PI * i) / rays;
        const r = i % 2 === 0 ? currentR : currentR * 0.48;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    } else {
      // Quantum prism diamond + split beams
      ctx.rotate(t * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, -currentR);
      ctx.lineTo(currentR, 0);
      ctx.lineTo(0, currentR);
      ctx.lineTo(-currentR, 0);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawBeam(ctx: CanvasRenderingContext2D, beam: EnergyBeam): void {
    const t = beam.life / beam.maxLife;
    const alpha = Math.sin(Math.min(1, t) * Math.PI) * (this.eyeCareMode ? 0.52 : 0.78);

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.lineCap = 'round';

    const grad = ctx.createLinearGradient(beam.from.x, beam.from.y, beam.to.x, beam.to.y);
    grad.addColorStop(0, beam.color);
    grad.addColorStop(0.5, beam.secondaryColor);
    grad.addColorStop(1, '#ffffff');

    // Outer plasma glow (softened to prevent eye glare)
    ctx.strokeStyle = grad;
    ctx.shadowColor = beam.color;
    ctx.shadowBlur = this.eyeCareMode ? 5 : 12;
    ctx.lineWidth = beam.width * (1.05 - t * 0.35);
    ctx.beginPath();
    ctx.moveTo(beam.from.x, beam.from.y);
    ctx.quadraticCurveTo(beam.ctrl.x, beam.ctrl.y, beam.to.x, beam.to.y);
    ctx.stroke();

    // Inner core
    ctx.strokeStyle = this.eyeCareMode ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.88)';
    ctx.lineWidth = Math.max(1.2, beam.width * 0.28);
    ctx.beginPath();
    ctx.moveTo(beam.from.x, beam.from.y);
    ctx.quadraticCurveTo(beam.ctrl.x, beam.ctrl.y, beam.to.x, beam.to.y);
    ctx.stroke();

    ctx.restore();
  }

  private drawLabel(ctx: CanvasRenderingContext2D, lbl: FloatingLabel): void {
    const t = lbl.life / lbl.maxLife;
    const popScale = t < 0.2 ? 0.6 + (t / 0.2) * 0.52 : 1.12 - Math.min(0.12, (t - 0.2) * 0.2);
    const alpha = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(lbl.x, lbl.y);
    ctx.scale(lbl.scale * popScale, lbl.scale * popScale);
    ctx.font = '900 24px "Trebuchet MS", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.shadowColor = lbl.glowColor;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(11, 16, 44, 0.88)';
    ctx.strokeText(lbl.text, 0, 0);

    ctx.fillStyle = lbl.color;
    ctx.fillText(lbl.text, 0, 0);
    ctx.restore();
  }

  private animate = (): void => {
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i]!;
      b.life += 1;
      this.drawBeam(ctx, b);
      if (b.life >= b.maxLife) this.beams.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i]!;
      sw.life += 1;
      this.drawShockwave(ctx, sw);
      if (sw.life >= sw.maxLife) this.shockwaves.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.rotation += p.vRot;
      p.life += 1;

      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;

      if (p.shape === 'star') {
        this.drawStar(ctx, p.size);
      } else if (p.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.65, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'slash') {
        ctx.fillRect(-p.size * 1.3, -p.size * 0.22, p.size * 2.6, p.size * 0.44);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }

    for (let i = this.labels.length - 1; i >= 0; i--) {
      const lbl = this.labels[i]!;
      lbl.y += lbl.vy;
      lbl.vy *= 0.96;
      lbl.life += 1;
      this.drawLabel(ctx, lbl);
      if (lbl.life >= lbl.maxLife) this.labels.splice(i, 1);
    }

    if (
      this.particles.length > 0 ||
      this.shockwaves.length > 0 ||
      this.beams.length > 0 ||
      this.labels.length > 0
    ) {
      this.rafId = window.requestAnimationFrame(this.animate);
    } else {
      this.rafId = null;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  };
}
