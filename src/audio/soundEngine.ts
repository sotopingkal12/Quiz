import type { AppSettings } from '../types/game';

export type SoundKey = 'tap' | 'tick' | 'correct' | 'wrong' | 'skip' | 'roundOver' | 'fanfare';

interface SoundOptions {
  /** For `tick`, set true on the final "GO" cue (1046.50 Hz, 220 ms). */
  go?: boolean;
  /** Set false to suppress device vibration for this cue (e.g. passive countdown ticks on forehead). */
  haptic?: boolean;
}

const HAPTIC_PATTERNS: Record<SoundKey, number | number[]> = {
  tap: 14,
  tick: 18,
  correct: [28, 30, 48],
  wrong: [90, 45, 90],
  skip: [32],
  roundOver: [45, 45, 70],
  fanfare: [30, 30, 30, 30, 90],
};

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: {
    type: 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
  };
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private vibrationEnabled = true;
  private audioSessionConfigured = false;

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

  /**
   * Configure iOS Safari audioSession to 'playback' so Web Audio bypasses the hardware Silent switch,
   * and unlock the lazy singleton AudioContext inside a user gesture. Never calls ctx.close().
   */
  unlockAudio(): void {
    if (typeof navigator !== 'undefined' && !this.audioSessionConfigured) {
      const nav = navigator as NavigatorWithAudioSession;
      if (nav.audioSession) {
        try {
          nav.audioSession.type = 'playback';
          this.audioSessionConfigured = true;
        } catch {
          // Silently ignore if browser rejects audioSession mutation
        }
      }
    }

    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }
  }

  /**
   * Fires device vibration when enabled in settings. Returns true if the browser accepted the pattern.
   * Note: Unsupported on iOS/iPadOS Safari (WebKit); safe no-op there.
   */
  vibrate(pattern: number | number[], force = false): boolean {
    if (!force && !this.vibrationEnabled) return false;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        return Boolean(navigator.vibrate(pattern));
      }
    } catch {
      // Unsupported on iOS Safari or blocked by browser policy
    }
    return false;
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
    if (options?.haptic !== false) {
      const hapticPattern = key === 'tick' && options?.go ? 36 : HAPTIC_PATTERNS[key];
      this.vibrate(hapticPattern);
    }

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
        } else {
          this.playTone({
            type: 'triangle',
            startFreq: 659.25,
            startTime: now,
            attackMs: 5,
            decayMs: 90,
            gainPeak: 0.22,
          });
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
        break;

      case 'wrong':
        this.playTone({
          type: 'sawtooth',
          startFreq: 185,
          endFreq: 140,
          startTime: now,
          attackMs: 8,
          decayMs: 95,
          gainPeak: 0.16,
          lowPassHz: 620,
        });
        this.playTone({
          type: 'sawtooth',
          startFreq: 150,
          endFreq: 110,
          startTime: now + 0.115,
          attackMs: 8,
          decayMs: 135,
          gainPeak: 0.18,
          lowPassHz: 560,
        });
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
        break;
      }
    }
  }
}

export const soundEngine = new SoundEngine();
