import type { AppSettings } from '../types/game';

export type SoundKey = 'tap' | 'tick' | 'correct' | 'skip' | 'roundOver' | 'fanfare';

interface SoundOptions {
  /** For `tick`, set true on the final "GO" cue (1046.50 Hz, 220 ms). */
  go?: boolean;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private vibrationEnabled = true;

  configure(settings: Pick<AppSettings, 'soundEnabled' | 'vibrationEnabled'>): void {
    this.soundEnabled = settings.soundEnabled;
    this.vibrationEnabled = settings.vibrationEnabled;
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  /** Unlock the lazy singleton AudioContext inside a user gesture. Never calls ctx.close(). */
  unlockAudio(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }
  }

  vibrate(pattern: number | number[]): void {
    if (!this.vibrationEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Unsupported on iOS Safari or blocked by browser policy
    }
  }

  private playTone(params: {
    type: OscillatorType;
    startFreq: number;
    endFreq?: number;
    startTime: number;
    attackMs: number;
    decayMs: number;
    gainPeak: number;
    lowPassHz?: number;
  }): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const { type, startFreq, endFreq, startTime, attackMs, decayMs, gainPeak, lowPassHz } = params;
    const attackSec = attackMs / 1000;
    const decaySec = decayMs / 1000;
    const endTime = startTime + attackSec + decaySec;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (typeof endFreq === 'number' && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), endTime);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), startTime + attackSec);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    if (typeof lowPassHz === 'number') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowPassHz, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(endTime + 0.02);
  }

  play(key: SoundKey, options?: SoundOptions): void {
    if (!this.soundEnabled) return;
    this.unlockAudio();
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (key) {
      case 'tap':
        this.playTone({
          type: 'sine',
          startFreq: 523.25,
          endFreq: 261.63,
          startTime: now,
          attackMs: 4,
          decayMs: 55,
          gainPeak: 0.18,
        });
        this.vibrate(12);
        break;

      case 'tick':
        if (options?.go) {
          this.playTone({
            type: 'triangle',
            startFreq: 1046.5,
            startTime: now,
            attackMs: 5,
            decayMs: 220,
            gainPeak: 0.22,
          });
          this.vibrate(35);
        } else {
          this.playTone({
            type: 'triangle',
            startFreq: 659.25,
            startTime: now,
            attackMs: 5,
            decayMs: 90,
            gainPeak: 0.22,
          });
          this.vibrate(18);
        }
        break;

      case 'correct':
        this.playTone({
          type: 'sine',
          startFreq: 523.25,
          startTime: now,
          attackMs: 8,
          decayMs: 180,
          gainPeak: 0.14,
        });
        this.playTone({
          type: 'triangle',
          startFreq: 523.25,
          startTime: now,
          attackMs: 8,
          decayMs: 180,
          gainPeak: 0.12,
        });
        this.playTone({
          type: 'sine',
          startFreq: 783.99,
          startTime: now + 0.09,
          attackMs: 8,
          decayMs: 180,
          gainPeak: 0.14,
        });
        this.playTone({
          type: 'triangle',
          startFreq: 783.99,
          startTime: now + 0.09,
          attackMs: 8,
          decayMs: 180,
          gainPeak: 0.12,
        });
        this.vibrate([25, 30, 35]);
        break;

      case 'skip':
        this.playTone({
          type: 'triangle',
          startFreq: 220.0,
          startTime: now,
          attackMs: 10,
          decayMs: 140,
          gainPeak: 0.16,
          lowPassHz: 600,
        });
        this.playTone({
          type: 'triangle',
          startFreq: 174.61,
          startTime: now + 0.07,
          attackMs: 10,
          decayMs: 140,
          gainPeak: 0.16,
          lowPassHz: 600,
        });
        this.vibrate(25);
        break;

      case 'roundOver':
        this.playTone({
          type: 'triangle',
          startFreq: 392.0,
          startTime: now,
          attackMs: 15,
          decayMs: 380,
          gainPeak: 0.12,
        });
        this.playTone({
          type: 'triangle',
          startFreq: 523.25,
          startTime: now,
          attackMs: 15,
          decayMs: 380,
          gainPeak: 0.12,
        });
        this.playTone({
          type: 'triangle',
          startFreq: 659.25,
          startTime: now + 0.14,
          attackMs: 15,
          decayMs: 380,
          gainPeak: 0.22,
        });
        this.vibrate([40, 40, 60]);
        break;

      case 'fanfare': {
        const notes = [
          { freq: 523.25, offset: 0, decay: 180 },
          { freq: 659.25, offset: 0.09, decay: 180 },
          { freq: 783.99, offset: 0.18, decay: 180 },
          { freq: 1046.5, offset: 0.27, decay: 550 },
        ];
        notes.forEach((n) => {
          this.playTone({
            type: 'triangle',
            startFreq: n.freq,
            startTime: now + n.offset,
            attackMs: 8,
            decayMs: n.decay,
            gainPeak: 0.24,
          });
        });
        this.vibrate([30, 30, 30, 30, 80]);
        break;
      }
    }
  }
}

export const soundEngine = new SoundEngine();
