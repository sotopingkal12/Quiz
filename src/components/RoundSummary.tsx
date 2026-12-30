import React from 'react';
import { Award, CheckCircle2, Home, Info, ArrowRight, RotateCcw, SkipForward } from 'lucide-react';
import type { MedleyState, Player, RoundCompletePayload } from '../types/game';
import { computeRoundMedleyDelta } from '../utils/medleyScoring';
import { TactileButton } from './TactileButton';

export interface RoundSummaryProps {
  players: [Player, Player, Player];
  result: RoundCompletePayload;
  medley: MedleyState | null;
  gameTitle: string;
  onContinue: () => void;
  onGoHome: () => void;
  onGoPodium: () => void;
}

export const RoundSummary: React.FC<RoundSummaryProps> = ({
  players,
  result,
  medley,
  gameTitle,
  onContinue,
  onGoHome,
  onGoPodium,
}) => {
  const medleyDelta = medley?.active ? computeRoundMedleyDelta(result) : null;
  const isFinalMedleyRound =
    Boolean(medley?.active) && medley !== null && medley.currentIndex + 1 >= medley.queue.length;

  return (
    <div className="flex-1 flex flex-col justify-center gap-5 py-2">
      <div className="mb-surface p-6 flex flex-col items-center text-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-[#009E73] text-[#1A2238] flex items-center justify-center shadow-[0_4px_0_#007354]">
          <Award className="w-9 h-9" />
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#0072B2]">
            {medley?.active
              ? `Medley Ronde ${medley.currentIndex + 1} / ${medley.queue.length}`
              : gameTitle}
          </span>
          <h1 className="mb-card-title text-[#1A2238]">Ronde Selesai!</h1>
          <p className="mb-body text-[#4A5568] max-w-md">{result.summary}</p>
        </div>

        {result.mode === 'COOP' && (
          <div className="w-full rounded-2xl bg-[#FFFBF2] border-2 border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
            <span className="text-sm font-extrabold text-[#4A5568]">Skor Tim Kompak</span>
            <span className="text-xl font-black text-[#0072B2] tabular-nums">
              {result.coopScore ?? 0} / {result.coopMaxScore ?? 0}
              {medleyDelta?.coopTier && medleyDelta.coopTier !== 'NONE' && (
                <span className="ml-2 text-sm font-extrabold text-[#009E73]">
                  ({medleyDelta.coopTier === 'GOLD' ? 'Emas +3' : 'Perak +2'})
                </span>
              )}
            </span>
          </div>
        )}

        <div className="w-full flex flex-col gap-2.5">
          {players.map((player, idx) => {
            const rawDelta = result.rawScores[idx] ?? 0;
            const rankDelta = medleyDelta ? medleyDelta.points[idx] : null;
            return (
              <div
                key={player.id}
                className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: player.color,
                  color: player.textColor,
                  boxShadow: `0 3px 0 ${player.lipColor}`,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl leading-none shrink-0" aria-hidden="true">
                    {player.symbol}
                  </span>
                  <div className="text-left min-w-0 leading-tight">
                    <div className="font-black text-base truncate">{player.name}</div>
                    <div className="text-xs font-bold opacity-85">
                      {rankDelta !== null ? `Skor ronde: ${rawDelta}` : `Total: ${player.score} poin`}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-white/90 text-[#1A2238] px-3 py-1 font-black text-base tabular-nums shrink-0">
                  +{rankDelta !== null ? rankDelta : rawDelta}
                </div>
              </div>
            );
          })}
        </div>

        {result.highlights && result.highlights.length > 0 && (
          <div className="w-full rounded-2xl bg-[#FFFBF2] border-2 border-[#E2E8F0] p-3 text-left max-h-48 overflow-y-auto flex flex-col gap-1.5">
            <span className="text-xs font-extrabold text-[#4A5568]">Catatan Ronde</span>
            {result.highlights.slice(0, 12).map((h, idx) => (
              <div key={`${h.label}-${idx}`} className="flex items-center gap-2 text-xs font-bold text-[#1A2238]">
                {h.status === 'correct' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#009E73] shrink-0" />
                ) : h.status === 'skip' ? (
                  <SkipForward className="w-4 h-4 text-[#E69F00] shrink-0" />
                ) : (
                  <Info className="w-4 h-4 text-[#0072B2] shrink-0" />
                )}
                <span className="truncate">{h.label}</span>
              </div>
            ))}
          </div>
        )}

        <div className="w-full flex flex-col gap-2.5 pt-2">
          {medley?.active ? (
            <TactileButton variant="primary" onClick={onContinue} className="w-full">
              {isFinalMedleyRound ? (
                <>
                  <Award className="w-5 h-5" />
                  Lihat Podium Akhir
                </>
              ) : (
                <>
                  <ArrowRight className="w-5 h-5" />
                  Lanjut Ronde {medley.currentIndex + 2}
                </>
              )}
            </TactileButton>
          ) : (
            <>
              <TactileButton variant="primary" onClick={onContinue} className="w-full">
                <RotateCcw className="w-5 h-5" />
                Main Lagi
              </TactileButton>
              <div className="grid grid-cols-2 gap-2.5">
                <TactileButton variant="warn" onClick={onGoPodium}>
                  <Award className="w-5 h-5" />
                  Podium
                </TactileButton>
                <TactileButton variant="neutral" onClick={onGoHome}>
                  <Home className="w-5 h-5" />
                  Beranda
                </TactileButton>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
