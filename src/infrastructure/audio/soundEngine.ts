import type { Operator } from '../../core/math/fraction';

/**
 * Kid-friendly Web Audio API cosmic synthesizer with elemental voices
 * tailored to +, -, *, / card fusion!
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    delaySec = 0,
    slideToFreq?: number,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playSelect(): void {
    this.playTone(523.25, 0.1, 'triangle', 0.12, 0, 659.25);
  }

  playOperator(op?: Operator): void {
    switch (op) {
      case '+':
        this.playTone(587.33, 0.11, 'triangle', 0.12, 0, 783.99);
        break;
      case '-':
        this.playTone(740, 0.1, 'sine', 0.11, 0, 523.25);
        break;
      case '*':
        this.playTone(659.25, 0.1, 'triangle', 0.12, 0, 987.77);
        this.playTone(987.77, 0.09, 'sine', 0.07, 0.04, 1318.5);
        break;
      case '/':
        this.playTone(880, 0.1, 'sine', 0.11, 0, 659.25);
        this.playTone(659.25, 0.09, 'triangle', 0.07, 0.04, 880);
        break;
      default:
        this.playTone(659.25, 0.09, 'sine', 0.11, 0, 740);
    }
  }

  playWhoosh(op: Operator): void {
    if (op === '+') {
      this.playTone(330, 0.18, 'sine', 0.09, 0, 660);
    } else if (op === '-') {
      this.playTone(820, 0.16, 'triangle', 0.09, 0, 340);
    } else if (op === '*') {
      this.playTone(392, 0.19, 'triangle', 0.1, 0, 1046.5);
    } else {
      this.playTone(698.46, 0.18, 'sine', 0.09, 0, 440);
    }
  }

  playMerge(op?: Operator): void {
    if (op === '+') {
      // Warm glowing fusion chord
      this.playTone(523.25, 0.16, 'triangle', 0.13, 0, 659.25);
      this.playTone(659.25, 0.18, 'sine', 0.11, 0.05, 783.99);
    } else if (op === '-') {
      // Crisp ice-laser slice chime
      this.playTone(987.77, 0.12, 'triangle', 0.12, 0, 587.33);
      this.playTone(783.99, 0.14, 'sine', 0.09, 0.05, 523.25);
    } else if (op === '*') {
      // Supernova starburst arpeggio
      this.playTone(523.25, 0.12, 'triangle', 0.12, 0);
      this.playTone(783.99, 0.14, 'triangle', 0.12, 0.04);
      this.playTone(1046.5, 0.18, 'sine', 0.11, 0.08, 1318.5);
    } else if (op === '/') {
      // Crystalline quantum split bell
      this.playTone(880, 0.13, 'sine', 0.12, 0);
      this.playTone(1174.66, 0.15, 'triangle', 0.1, 0.045);
      this.playTone(659.25, 0.16, 'sine', 0.09, 0.08);
    } else {
      this.playTone(440, 0.12, 'triangle', 0.13, 0, 660);
      this.playTone(660, 0.14, 'sine', 0.1, 0.06, 880);
    }
  }

  /** 消消乐连锁音高逐级上升（声音默认关时 getContext 直接返回）。 */
  playMatch3Clear(combo: number): void {
    const step = Math.min(Math.max(combo, 1), 6) - 1;
    const base = 523.25 * 2 ** (step * 2 / 12);
    this.playTone(base, 0.13, 'triangle', 0.12, 0, base * 1.335);
    this.playTone(base * 1.5, 0.15, 'sine', 0.09, 0.04, base * 2);
  }

  playUndo(): void {
    this.playTone(520, 0.11, 'sine', 0.09, 0, 320);
    this.playTone(390, 0.1, 'triangle', 0.07, 0.04, 260);
  }

  playWrong(): void {
    this.playTone(300, 0.16, 'triangle', 0.12, 0, 220);
    this.playTone(240, 0.2, 'triangle', 0.1, 0.1, 180);
  }

  playSolved(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.26, 'triangle', 0.14, idx * 0.065);
    });
  }

  playFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.32, 'triangle', 0.15, idx * 0.08);
    });
  }

  playTick(): void {
    this.playTone(880, 0.045, 'sine', 0.06);
  }
}

export const soundEngine = new SoundEngine();
