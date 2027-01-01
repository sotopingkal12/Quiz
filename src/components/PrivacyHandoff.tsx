import React, { useEffect, useRef, useState } from 'react';
import { Hand } from 'lucide-react';
import type { Player } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export interface PrivacyHandoffProps {
  player: Player;
  subtitle: string;
  warningText?: string;
  buttonLabel?: string;
  onUnlock: () => void;
}

const HOLD_DURATION_MS = 600;
const DOUBLE_TAP_WINDOW_MS = 450;
const RING_RADIUS = 16;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const PrivacyHandoff: React.FC<PrivacyHandoffProps> = ({
  player,
  subtitle,
  warningText,
  buttonLabel,
  onUnlock,
}) => {
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const holdTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const lastTapRef = useRef<number>(0);
  const confirmLockRef = useRef<boolean>(false);

  const clearHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHoldProgress(0);
  };

  useEffect(() => {
    confirmLockRef.current = false;
    return () => {
      clearHold();
    };
  }, [player.id, subtitle]);

  const fireUnlock = () => {
    if (confirmLockRef.current) return;
    confirmLockRef.current = true;
    clearHold();
    soundEngine.play('tap');
    onUnlock();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    soundEngine.unlockAudio();

    const now = performance.now();
    if (now - lastTapRef.current <= DOUBLE_TAP_WINDOW_MS) {
      lastTapRef.current = 0;
      fireUnlock();
      return;
    }
    lastTapRef.current = now;

    clearHold();
    holdStartRef.current = now;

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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fireUnlock();
    }
  };

  const dashOffset = RING_CIRCUMFERENCE * (1 - holdProgress);
  const showWarning =
    Boolean(warningText) &&
    warningText !== 'Jangan intip!' &&
    !warningText?.endsWith('jangan intip!');

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="privacy-handoff-hold fixed inset-0 z-40 bg-[#FFFBF2] overflow-y-auto flex flex-col items-center justify-center p-5 landscape:p-3 mb-safe-overlay text-center select-none"
    >
      <div className="w-full max-w-sm landscape:max-w-xl my-auto flex flex-col landscape:flex-row items-center justify-center gap-4 landscape:gap-6">
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center text-4xl font-black shrink-0"
          style={{
            backgroundColor: player.color,
            color: player.textColor,
            boxShadow: `0 5px 0 ${player.lipColor}`,
          }}
          aria-hidden="true"
        >
          {player.symbol}
        </div>

        <div className="flex flex-col items-center landscape:items-start landscape:text-left gap-2 flex-1 min-w-0">
          <div className="flex flex-col gap-0.5">
            <h2 className="mb-card-title text-[#1A2238]">{player.name}</h2>
            <p className="text-sm font-bold text-[#4A5568]">{subtitle}</p>
          </div>

          {showWarning && (
            <p className="text-xs font-extrabold text-[#D55E00]">{warningText}</p>
          )}

          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerUp={clearHold}
            onPointerCancel={clearHold}
            onPointerLeave={clearHold}
            onKeyDown={handleKeyDown}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              backgroundColor: player.color,
              color: player.textColor,
              ['--lip' as string]: player.lipColor,
            }}
            className="privacy-handoff-hold mb-tactile w-full max-w-xs min-h-[68px] landscape:min-h-[58px] px-5 py-2.5 rounded-2xl font-extrabold flex items-center justify-center gap-3 mt-1"
          >
            <svg
              width="36"
              height="36"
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
              <span className="inline-flex items-center gap-1.5 text-base font-black">
                <Hand className="w-4 h-4 shrink-0" />
                {buttonLabel ?? 'Tahan untuk Buka'}
              </span>
              <span className="text-[11px] font-bold opacity-85">
                Tahan / ketuk 2×
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
