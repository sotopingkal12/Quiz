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
  if (compact) {
    return (
      <div
        className={`flex flex-col gap-1 rounded-2xl px-2.5 py-2 font-extrabold select-none transition-transform ${
          active ? 'ring-4 ring-[#1A2238]/25 -translate-y-0.5' : ''
        } ${className}`}
        style={{
          backgroundColor: player.color,
          color: player.textColor,
          boxShadow: `0 3px 0 ${player.lipColor}`,
        }}
      >
        <div className="flex items-center justify-between gap-1">
          <span aria-hidden="true" className="text-base leading-none shrink-0">
            {player.symbol}
          </span>
          {showScore && (
            <span className="shrink-0 rounded-lg bg-white/90 text-[#1A2238] px-1.5 py-0.5 text-xs font-black tabular-nums leading-none">
              {player.score}
            </span>
          )}
        </div>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-xs">{player.name}</div>
          <div className="text-[10px] font-bold opacity-85">{player.ageTier}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-2 rounded-2xl px-3.5 py-2.5 font-extrabold select-none transition-transform ${
        active ? 'ring-4 ring-[#1A2238]/25 -translate-y-0.5' : ''
      } ${className}`}
      style={{
        backgroundColor: player.color,
        color: player.textColor,
        boxShadow: `0 3px 0 ${player.lipColor}`,
      }}
    >
      <span aria-hidden="true" className="shrink-0 leading-none text-xl">
        {player.symbol}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm">{player.name}</div>
        <div className="text-[11px] font-bold opacity-85">{player.ageTier}</div>
      </div>
      {showScore && (
        <span className="shrink-0 rounded-xl bg-white/90 text-[#1A2238] px-2.5 py-1 text-sm font-black tabular-nums">
          {player.score}
        </span>
      )}
    </div>
  );
};
