import React, { useEffect } from 'react';
import { Home, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { MedleyState, Player } from '../types/game';
import { rankFinalPlayers } from '../utils/medleyScoring';
import { soundEngine } from '../audio/soundEngine';
import { TactileButton } from './TactileButton';

export interface PodiumScreenProps {
  players: [Player, Player, Player];
  medley: MedleyState | null;
  onPlayAgain: () => void;
  onGoHome: () => void;
}

const WHOLESOME_TITLES: readonly string[] = [
  'Bintang Semangat',
  'Raja & Ratu Ide',
  'Jagoan Kompak',
];

export const PodiumScreen: React.FC<PodiumScreenProps> = ({
  players,
  medley,
  onPlayAgain,
  onGoHome,
}) => {
  const scores: [number, number, number] = medley?.active
    ? medley.medleyPoints
    : [players[0].score, players[1].score, players[2].score];

  const ranked = rankFinalPlayers(
    players,
    scores,
    medley?.active ? medley.completedResults : []
  );

  const hasCoWinners = ranked.some((entry) => entry.isCoWinner);

  useEffect(() => {
    soundEngine.play('fanfare');
  }, []);

  const rankLabel = (rank: number, isCoWinner: boolean) => {
    if (isCoWinner) return 'Juara Bersama';
    if (rank === 1) return 'Peringkat 1';
    if (rank === 2) return 'Peringkat 2';
    return 'Peringkat 3';
  };

  return (
    <div className="flex-1 flex flex-col justify-center gap-5 py-2">
      <div className="mb-surface p-6 flex flex-col items-center text-center gap-5">
        <div className="w-20 h-20 rounded-full bg-[#E69F00] text-[#1A2238] flex items-center justify-center shadow-[0_6px_0_#B57D00]">
          <Trophy className="w-10 h-10" />
        </div>

        <div className="flex flex-col gap-1">
          <h1 className="mb-card-title text-[#1A2238]">
            {hasCoWinners ? 'Selamat, Juara Bersama!' : 'Hebat Sekali Bertiga!'}
          </h1>
          <p className="mb-body text-[#4A5568]">
            Semua bermain sportif dan penuh tawa hari ini.
          </p>
        </div>

        <div className="w-full flex flex-col gap-3">
          {ranked.map((entry, idx) => (
            <div
              key={entry.player.id}
              className={`rounded-2xl p-4 flex items-center justify-between gap-3 ${
                entry.rank === 1 ? 'ring-4 ring-[#E69F00]/40' : ''
              }`}
              style={{
                backgroundColor: entry.player.color,
                color: entry.player.textColor,
                boxShadow: `0 4px 0 ${entry.player.lipColor}`,
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                  {entry.player.symbol}
                </span>
                <div className="text-left min-w-0">
                  <div className="text-xs font-extrabold uppercase opacity-90">
                    {rankLabel(entry.rank, entry.isCoWinner)}
                  </div>
                  <div className="text-xl font-black truncate">{entry.player.name}</div>
                  <div className="inline-flex items-center gap-1 text-xs font-bold opacity-90">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{WHOLESOME_TITLES[idx % WHOLESOME_TITLES.length]}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-white/95 text-[#1A2238] px-3.5 py-2 text-center shrink-0">
                <div className="text-2xl font-black leading-none tabular-nums">
                  {entry.medleyPoints}
                </div>
                <div className="text-[10px] font-extrabold text-[#4A5568] uppercase">poin</div>
              </div>
            </div>
          ))}
        </div>

        <div className="w-full flex flex-col gap-2.5 pt-1">
          <TactileButton variant="primary" onClick={onPlayAgain} className="w-full">
            <RotateCcw className="w-5 h-5" />
            Main Lagi
          </TactileButton>
          <TactileButton variant="neutral" onClick={onGoHome} className="w-full">
            <Home className="w-5 h-5" />
            Kembali ke Beranda
          </TactileButton>
        </div>
      </div>
    </div>
  );
};
