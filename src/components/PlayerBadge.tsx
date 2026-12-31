import React from 'react';
import type { Player } from '../types/game';

export interface PlayerBadgeProps {
  player: Player;
  showScore?: boolean;
  active?: boolean;
  compact?: boolean;
  className?: string;
}

export const PlayerBadge: React.FC<PlayerBadgeProps> = ({
  player,
  showScore = true,
  active = false,
  compact = false,
  className = '',
}) => {
  if (compact && !showScore) {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-2xl px-3 py-2 font-extrabold select-none transition-transform max-w-full ${
          active ? 'ring-4 ring-[#1A2238]/20 -translate-y-0.5' : ''
        } ${className}`}
        style={{
          backgroundColor: player.color,
          color: player.textColor,
          boxShadow: `inset 0 2px 0 rgba(255,255,255,0.26), 0 3px 0 ${player.lipColor}`,
        }}
      >
        <span
          aria-hidden="true"
          className="w-6 h-6 rounded-lg bg-black/15 inline-flex items-center justify-center text-sm leading-none shrink-0"
        >
          {player.symbol}
        </span>
        <span className="truncate text-sm font-black">{player.name}</span>
        <span className="text-[11px] font-bold opacity-85 shrink-0">· {player.ageTier}</span>
      </div>
    );
  }

  if (compact) {
    return (
      <div
        className={`flex flex-col gap-1.5 rounded-2xl px-3 py-2.5 font-extrabold select-none transition-transform ${
          active ? 'ring-4 ring-[#1A2238]/20 -translate-y-0.5' : ''
        } ${className}`}
        style={{
          backgroundColor: player.color,
          color: player.textColor,
          boxShadow: `inset 0 2px 0 rgba(255,255,255,0.26), 0 3px 0 ${player.lipColor}`,
        }}
      >
        <div className="flex items-center justify-between gap-1.5">
          <span
            aria-hidden="true"
            className="w-6 h-6 rounded-lg bg-black/15 inline-flex items-center justify-center text-sm leading-none shrink-0"
          >
            {player.symbol}
          </span>
          {showScore && (
            <span className="shrink-0 rounded-lg bg-white/95 text-[#1A2238] px-2 py-0.5 text-xs font-black tabular-nums leading-none shadow-[0_1px_0_rgba(0,0,0,0.12)]">
              {player.score}
            </span>
          )}
        </div>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-xs sm:text-sm font-black">{player.name}</div>
          <div className="text-[11px] font-bold opacity-85">{player.ageTier}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 font-extrabold select-none transition-transform ${
        active ? 'ring-4 ring-[#1A2238]/20 -translate-y-0.5' : ''
      } ${className}`}
      style={{
        backgroundColor: player.color,
        color: player.textColor,
        boxShadow: `inset 0 2px 0 rgba(255,255,255,0.26), 0 3px 0 ${player.lipColor}`,
      }}
    >
      <span
        aria-hidden="true"
        className="w-8 h-8 rounded-xl bg-black/15 inline-flex items-center justify-center shrink-0 leading-none text-lg"
      >
        {player.symbol}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-black">{player.name}</div>
        <div className="text-[11px] font-bold opacity-85">{player.ageTier}</div>
      </div>
      {showScore && (
        <span className="shrink-0 rounded-xl bg-white/95 text-[#1A2238] px-2.5 py-1 text-sm font-black tabular-nums shadow-[0_1px_0_rgba(0,0,0,0.12)]">
          {player.score}
        </span>
      )}
    </div>
  );
};
