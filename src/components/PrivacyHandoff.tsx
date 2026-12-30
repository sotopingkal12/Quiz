import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EyeOff, Hand } from 'lucide-react';
import type { Player } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export interface PrivacyHandoffProps {
  player: Player;
  subtitle?: string;
  warningText?: string;
  buttonLabel?: string;
  onUnlock: () => void;
}

const HOLD_DURATION_MS = 600;
const DOUBLE_TAP_WINDOW_MS = 350;
const RING_RADIUS = 16;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const PrivacyHandoff: React.FC<PrivacyHandoffProps> = ({
  player,
  subtitle = 'Giliranmu sekarang!',
  warningText = 'Pastikan 2 pemain lain tidak mengintip layar.',
  buttonLabel,
  onUnlock,
}) => {
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const [isHolding, setIsHolding] = useState<boolean>(false);

  const confirmLockRef = useRef<boolean>(false);
  const holdTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const lastTapRef = useRef<number>(0);

  const clearHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsHolding(false);
    setHoldProgress(0);
  }, []);

  useEffect(() => {
    confirmLockRef.current = false;
    return () => {
      clearHold();
    };
  }, [player.id, clearHold]);

  const fireUnlock = useCallback(() => {
    if (confirmLockRef.current) return;
    confirmLockRef.current = true;
    clearHold();
    soundEngine.unlockAudio();
    soundEngine.play('tap');
    soundEngine.vibrate(25);
    onUnlock();
  }, [clearHold, onUnlock]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (confirmLockRef.current) return;
    e.preventDefault();
    soundEngine.unlockAudio();

    const now = Date.now();
    if (now - lastTapRef.current <= DOUBLE_TAP_WINDOW_MS) {
      lastTapRef.current = 0;
      fireUnlock();
      return;
    }
    lastTapRef.current = now;

    clearHold();
    setIsHolding(true);
    holdStartRef.current = performance.now();

    const step = (ts: number) => {
      const elapsed = ts - holdStartRef.current;
      const ratio = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(ratio);
      if (ratio < 1 && !confirmLockRef.current) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };
    rafRef.current = window.requestAnimationFrame(step);

    holdTimerRef.current = window.setTimeout(() => {
      fireUnlock();
    }, HOLD_DURATION_MS);
  };

  const dashOffset = RING_CIRCUMFERENCE * (1 - holdProgress);

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="privacy-handoff-hold fixed inset-0 z-40 bg-[#FFFBF2] flex flex-col items-center justify-center p-6 text-center select-none"
    >
      <div className="w-full max-w-md flex flex-col items-center gap-5">
        <div
          className="w-24 h-24 rounded-full flex items-center justify-center text-5xl font-black"
          style={{
            backgroundColor: player.color,
            color: player.textColor,
            boxShadow: `0 6px 0 ${player.lipColor}`,
          }}
          aria-hidden="true"
        >
          {player.symbol}
        </div>

        <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#4A5568]">
          <EyeOff className="w-4 h-4" />
          <span>Oper HP Sekarang</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="mb-card-title text-[#1A2238]">Berikan ke {player.name}</h2>
          <p className="mb-body text-[#4A5568]">{subtitle}</p>
        </div>

        <p className="text-sm font-extrabold text-[#D55E00] max-w-xs">{warningText}</p>

        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerUp={clearHold}
          onPointerCancel={clearHold}
          onPointerLeave={clearHold}
          onContextMenu={(e) => e.preventDefault()}
          style={{
            backgroundColor: player.color,
            color: player.textColor,
            ['--lip' as string]: player.lipColor,
          }}
          className={`privacy-handoff-hold mb-tactile w-full max-w-sm min-h-[76px] px-5 py-3 rounded-2xl font-extrabold flex items-center justify-center gap-3 ${
            isHolding ? 'translate-y-1 shadow-none' : ''
          }`}
        >
          <svg
            width="40"
            height="40"
            viewBox="0 0 40 40"
            className="-rotate-90 shrink-0"
            aria-hidden="true"
          >
            <circle
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeWidth="4"
            />
            <circle
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="flex flex-col items-start text-left leading-tight">
            <span className="inline-flex items-center gap-1.5 text-lg font-black">
              <Hand className="w-5 h-5 shrink-0" />
              {buttonLabel ?? `Saya ${player.name} — Buka`}
            </span>
            <span className="text-xs font-bold opacity-90">
              Tahan 0,6 detik atau ketuk 2×
            </span>
          </div>
        </button>
      </div>
    </div>
  );
};
