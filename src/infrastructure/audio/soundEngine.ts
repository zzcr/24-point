/**
 * Kid-friendly Web Audio API cosmic synthesizer.
 * Zero external audio files needed — instant response, pleasant marimba/chime tones.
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
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + durationSec);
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
    this.playTone(523.25, 0.1, 'triangle', 0.12, 0, 620);
  }

  playOperator(): void {
    this.playTone(659.25, 0.09, 'sine', 0.11, 0, 740);
  }

  playMerge(): void {
    this.playTone(440, 0.12, 'triangle', 0.13, 0, 660);
    this.playTone(660, 0.14, 'sine', 0.1, 0.06, 880);
  }

  playUndo(): void {
    this.playTone(460, 0.1, 'sine', 0.09, 0, 320);
  }

  playWrong(): void {
    this.playTone(300, 0.16, 'triangle', 0.12, 0, 220);
    this.playTone(240, 0.2, 'triangle', 0.1, 0.1, 180);
  }

  playSolved(): void {
    // Bright C-major cosmic arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.14, idx * 0.075);
    });
  }

  playFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.3, 'triangle', 0.15, idx * 0.09);
    });
  }

  playTick(): void {
    this.playTone(880, 0.045, 'sine', 0.06);
  }
}

export const soundEngine = new SoundEngine();
