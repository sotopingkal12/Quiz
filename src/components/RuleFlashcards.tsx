import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { MiniGameId } from '../types/game';
import { GAME_RULES, RULES_SEEN_KEY_PREFIX, type RuleVisualType } from '../data/gameRules';
import { soundEngine } from '../audio/soundEngine';
import { TactileButton } from './TactileButton';

function readSeenFlag(gameId: MiniGameId): boolean {
  try {
    return window.localStorage.getItem(`${RULES_SEEN_KEY_PREFIX}${gameId}`) === '1';
  } catch {
    return false;
  }
}

function writeSeenFlag(gameId: MiniGameId): void {
  try {
    window.localStorage.setItem(`${RULES_SEEN_KEY_PREFIX}${gameId}`, '1');
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function useRuleDeck(gameId: MiniGameId) {
  const [hasSeen, setHasSeen] = useState<boolean>(() => readSeenFlag(gameId));
  const [showRules, setShowRules] = useState<boolean>(() => !readSeenFlag(gameId));

  const openRules = useCallback(() => {
    soundEngine.play('tap');
    setShowRules(true);
  }, []);

  const closeAndMarkSeen = useCallback(() => {
    writeSeenFlag(gameId);
    setHasSeen(true);
    setShowRules(false);
  }, [gameId]);

  return {
    hasSeen,
    showRules,
    openRules,
    closeAndMarkSeen,
  };
}

export const RuleTriggerButton: React.FC<{ onClick: () => void; label?: string }> = ({
  onClick,
  label = 'Cara Main (Kartu Aturan)',
}) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full max-w-sm min-h-[44px] px-4 py-2 rounded-2xl bg-[#FFFBF2] border-2 border-[#E5DCCB] text-xs font-black text-[#0072B2] inline-flex items-center justify-center gap-2 active:translate-y-0.5 transition-transform"
  >
    <BookOpen className="w-4 h-4 shrink-0" />
    <span>{label}</span>
  </button>
);

const BunglonMicroVisual: React.FC<{ type: RuleVisualType }> = ({ type }) => {
  if (type === 'bunglon_roles') {
    return (
      <div className="w-full grid grid-cols-3 gap-1.5 text-center text-[11px] font-black">
        <div className="rounded-xl bg-[#009E73]/15 border border-[#009E73]/40 p-2 text-[#005E44]">
          <div className="text-lg">🕵️</div>
          <div>Warga 1</div>
          <div className="text-[10px] font-bold opacity-80">Tahu kata</div>
        </div>
        <div className="rounded-xl bg-[#009E73]/15 border border-[#009E73]/40 p-2 text-[#005E44]">
          <div className="text-lg">🕵️‍♀️</div>
          <div>Warga 2</div>
          <div className="text-[10px] font-bold opacity-80">Tahu kata</div>
        </div>
        <div className="rounded-xl bg-[#D55E00]/15 border border-[#D55E00]/45 p-2 text-[#A34800]">
          <div className="text-lg">🦎</div>
          <div>Bunglon</div>
          <div className="text-[10px] font-bold opacity-80">Tebak-tebak!</div>
        </div>
      </div>
    );
  }

  if (type === 'bunglon_grid') {
    const sample = ['Bakso', 'Soto', 'Sate', 'Pempek', 'Siomay', 'Gudeg', 'Martabak', 'Seblak'];
    return (
      <div className="w-full grid grid-cols-4 gap-1 text-[10px] font-black">
        {sample.map((w, i) => (
          <div
            key={w}
            className={`rounded-lg py-1.5 px-1 text-center truncate border ${
              i === 0
                ? 'bg-[#009E73] text-white border-[#007354]'
                : 'bg-[#F6EFE2] text-[#1A2238] border-[#E5DCCB]'
            }`}
          >
            {w}
          </div>
        ))}
      </div>
    );
  }

  if (type === 'bunglon_clues') {
    return (
      <div className="w-full grid grid-cols-3 gap-1.5 text-[10px] font-black text-center">
        <div className="rounded-xl bg-[#009E73]/15 border border-[#009E73]/40 p-1.5 text-[#005E44]">
          <div>✅ Aman</div>
          <div className="text-xs text-[#1A2238] mt-0.5">&ldquo;Kaldu&rdquo;</div>
        </div>
        <div className="rounded-xl bg-[#E69F00]/20 border border-[#E69F00]/50 p-1.5 text-[#8A5F00]">
          <div>⚠️ Jelas</div>
          <div className="text-xs text-[#1A2238] mt-0.5">&ldquo;Bulat-kuah&rdquo;</div>
        </div>
        <div className="rounded-xl bg-[#D55E00]/15 border border-[#D55E00]/40 p-1.5 text-[#A34800]">
          <div>❌ Umum</div>
          <div className="text-xs text-[#1A2238] mt-0.5">&ldquo;Enak&rdquo;</div>
        </div>
      </div>
    );
  }

  if (type === 'bunglon_vote') {
    return (
      <div className="w-full flex items-center justify-center gap-2 text-[11px] font-black">
        <span className="px-2.5 py-1 rounded-xl bg-[#0072B2]/15 text-[#005586]">2 Suara → Tertuduh</span>
        <span className="text-[#94A3B8]">atau</span>
        <span className="px-2.5 py-1 rounded-xl bg-[#D55E00]/15 text-[#A34800]">1-1-1 → 15 dtk</span>
      </div>
    );
  }

  return (
    <div className="w-full grid grid-cols-2 gap-1.5 text-[10px] font-extrabold text-left">
      <div className="rounded-xl bg-[#009E73]/12 border border-[#009E73]/30 px-2 py-1.5 text-[#005E44]">
        Ketahuan &amp; gagal → Warga +2
      </div>
      <div className="rounded-xl bg-[#0072B2]/12 border border-[#0072B2]/30 px-2 py-1.5 text-[#005586]">
        Ketahuan &amp; benar → Bunglon +2, Warga +1
      </div>
      <div className="rounded-xl bg-[#D55E00]/12 border border-[#D55E00]/30 px-2 py-1.5 text-[#A34800]">
        Salah tuduh → Bunglon +2
      </div>
      <div className="rounded-xl bg-[#E69F00]/16 border border-[#E69F00]/40 px-2 py-1.5 text-[#8A5F00]">
        Seri 1-1-1 (2×) → Bunglon +1
      </div>
    </div>
  );
};

export interface RuleFlashcardsProps {
  gameId: MiniGameId;
  gameTitle: string;
  isOpen: boolean;
  isReturningPlayer: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

export const RuleFlashcards: React.FC<RuleFlashcardsProps> = ({
  gameId,
  gameTitle,
  isOpen,
  isReturningPlayer,
  onComplete,
  onSkip,
}) => {
  const cards = GAME_RULES[gameId];
  const [index, setIndex] = useState<number>(0);
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; time: number; locked: boolean } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setIndex(0);
      setDragOffsetX(0);
      setIsDragging(false);
    }
  }, [isOpen, gameId]);

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(cards.length - 1, next));
      if (clamped !== index) {
        soundEngine.play('tap');
        setIndex(clamped);
      }
    },
    [cards.length, index]
  );

  const handleFinish = useCallback(() => {
    soundEngine.play('correct');
    onComplete();
  }, [onComplete]);

  // Keyboard navigation when open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(index + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(index - 1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        soundEngine.play('tap');
        onSkip();
      } else if (e.key === 'Enter' && index === cards.length - 1) {
        e.preventDefault();
        handleFinish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, index, cards.length, goTo, onSkip, handleFinish]);

  if (!isOpen || cards.length === 0) return null;

  const isLast = index === cards.length - 1;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = { x: e.clientX, y: e.clientY, time: performance.now(), locked: false };
    setIsDragging(true);
    setDragOffsetX(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        // User is scrolling vertically; release horizontal drag
        dragStartRef.current = null;
        setIsDragging(false);
        setDragOffsetX(0);
        return;
      }
      start.locked = true;
    }

    const atStartEdge = index === 0 && dx > 0;
    const atEndEdge = index === cards.length - 1 && dx < 0;
    setDragOffsetX(atStartEdge || atEndEdge ? dx * 0.25 : dx);
  };

  const finishDrag = (clientX?: number) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setIsDragging(false);

    if (!start || !start.locked || typeof clientX !== 'number') {
      setDragOffsetX(0);
      return;
    }

    const dx = clientX - start.x;
    const elapsed = Math.max(1, performance.now() - start.time);
    const velocity = Math.abs(dx) / elapsed;
    const width = trackRef.current?.clientWidth ?? 320;
    const threshold = Math.min(72, width * 0.22);

    if (Math.abs(dx) > threshold || (velocity > 0.45 && Math.abs(dx) > 24)) {
      if (dx < 0 && index < cards.length - 1) {
        goTo(index + 1);
      } else if (dx > 0 && index > 0) {
        goTo(index - 1);
      }
    }
    setDragOffsetX(0);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rule-card-title"
      className="fixed inset-0 z-50 bg-[#1A2238]/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 mb-safe-overlay"
    >
      <div className="w-full max-w-md landscape:max-w-xl max-h-[calc(100dvh-24px)] landscape:max-h-[calc(100dvh-16px)] flex flex-col rounded-3xl bg-white border-2 border-[#E5DCCB] shadow-2xl overflow-hidden mb-pop-in">
        {/* Compact Header */}
        <div className="shrink-0 px-4 py-2.5 border-b border-[#E5DCCB] bg-[#FFFBF2] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-1 rounded-xl bg-[#0072B2]/12 text-[#005586] text-xs font-black tabular-nums shrink-0">
              {index + 1} / {cards.length}
            </span>
            <span id="rule-card-title" className="text-sm font-black text-[#1A2238] truncate">
              Aturan {gameTitle}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.play('tap');
              onSkip();
            }}
            className="min-h-[38px] px-2.5 rounded-xl text-xs font-extrabold text-[#4A5568] hover:bg-[#F6EFE2] inline-flex items-center gap-1 shrink-0"
          >
            <span>{isReturningPlayer ? 'Sudah Paham' : 'Lewati'}</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Swipeable Card Viewport */}
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishDrag(e.clientX)}
          onPointerCancel={() => finishDrag()}
          style={{ touchAction: 'pan-y' }}
          className="flex-1 min-h-0 overflow-hidden select-none cursor-grab active:cursor-grabbing"
        >
          <div
            className="flex h-full"
            style={{
              transform: `translate3d(calc(${-index * 100}% + ${dragOffsetX}px), 0, 0)`,
              transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {cards.map((card) => (
              <div
                key={card.id}
                className="w-full shrink-0 h-full overflow-y-auto px-5 py-4 landscape:py-2.5 flex flex-col items-center justify-center text-center gap-3 landscape:gap-2"
              >
                <div className="flex items-center gap-2">
                  <div
                    className="w-14 h-14 landscape:w-11 landscape:h-11 rounded-2xl flex items-center justify-center text-3xl landscape:text-2xl shadow-sm shrink-0"
                    style={{ backgroundColor: `${card.accent}20` }}
                    aria-hidden="true"
                  >
                    {card.emoji}
                  </div>
                  {card.badge && (
                    <span
                      className="px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wide text-white"
                      style={{ backgroundColor: card.accent }}
                    >
                      {card.badge}
                    </span>
                  )}
                </div>

                <h3 className="text-xl landscape:text-lg font-black text-[#1A2238] leading-tight">
                  {card.headline}
                </h3>

                <p className="text-sm font-semibold text-[#4A5568] leading-relaxed max-w-md">
                  {card.body}
                </p>

                {card.visual && <BunglonMicroVisual type={card.visual} />}

                {card.example && (
                  <div className="w-full rounded-2xl bg-[#FFFBF2] border-2 border-[#E5DCCB] px-3.5 py-2.5 text-xs font-bold text-[#1A2238] leading-snug text-left">
                    {card.example}
                  </div>
                )}

                <span className="text-[11px] font-bold text-[#94A3B8]">
                  ← Geser kartu kiri / kanan →
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="shrink-0 px-4 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))] border-t border-[#E5DCCB] bg-[#FFFBF2] flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
              aria-label="Kartu sebelumnya"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white border-2 border-[#E5DCCB] text-[#1A2238] flex items-center justify-center disabled:opacity-35"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5" role="tablist" aria-label="Halaman kartu aturan">
              {cards.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-label={`Kartu ${idx + 1}`}
                  aria-current={idx === index ? 'step' : undefined}
                  className="p-1.5 flex items-center justify-center"
                >
                  <span
                    className={`h-2.5 rounded-full transition-all ${
                      idx === index ? 'w-7 bg-[#0072B2]' : 'w-2.5 bg-[#CBD5E1]'
                    }`}
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={isLast}
              onClick={() => goTo(index + 1)}
              aria-label="Kartu berikutnya"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white border-2 border-[#E5DCCB] text-[#1A2238] flex items-center justify-center disabled:opacity-35"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {isLast ? (
            <TactileButton variant="correct" onClick={handleFinish} className="w-full">
              <Check className="w-5 h-5" />
              Paham! Ayo Main
            </TactileButton>
          ) : (
            <TactileButton variant="primary" onClick={() => goTo(index + 1)} className="w-full">
              Lanjut ({index + 1}/{cards.length})
              <ChevronRight className="w-5 h-5" />
            </TactileButton>
          )}
        </div>
      </div>
    </div>
  );
};
