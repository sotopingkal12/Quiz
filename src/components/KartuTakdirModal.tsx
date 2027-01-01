import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownUp,
  Crown,
  EyeOff,
  Hand,
  ShieldCheck,
  Sparkles,
  Timer,
  Zap,
} from 'lucide-react';
import type { KartuTakdirDef, KartuTakdirId, Player, PlayerIndex } from '../types/game';
import { getTakdirDef } from '../utils/kartuTakdir';
import { soundEngine } from '../audio/soundEngine';

export interface KartuTakdirModalProps {
  open: boolean;
  nextRoundNumber: number;
  nextGameTitle: string;
  choices: [KartuTakdirId, KartuTakdirId];
  picker: PlayerIndex | 'TIE_AUTO';
  players: [Player, Player, Player];
  onSelect: (cardId: KartuTakdirId) => void;
}

const COUNTDOWN_SECONDS = 5;

function renderTakdirIcon(iconName: KartuTakdirDef['iconName'], className: string) {
  switch (iconName) {
    case 'Zap':
      return <Zap className={className} />;
    case 'ArrowDownUp':
      return <ArrowDownUp className={className} />;
    case 'Crown':
      return <Crown className={className} />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} />;
    case 'Hand':
      return <Hand className={className} />;
    case 'EyeOff':
      return <EyeOff className={className} />;
  }
}

export const KartuTakdirModal: React.FC<KartuTakdirModalProps> = ({
  open,
  nextRoundNumber,
  nextGameTitle,
  choices,
  picker,
  players,
  onSelect,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(COUNTDOWN_SECONDS);
  const [pickedId, setPickedId] = useState<KartuTakdirId | null>(null);
  const didPickRef = useRef<boolean>(false);

  const commitPick = (cardId: KartuTakdirId) => {
    if (didPickRef.current) return;
    didPickRef.current = true;
    setPickedId(cardId);
    soundEngine.play('tap');
    onSelect(cardId);
  };

  useEffect(() => {
    if (!open) {
      didPickRef.current = false;
      setPickedId(null);
      setSecondsLeft(COUNTDOWN_SECONDS);
      return;
    }

    didPickRef.current = false;
    setPickedId(null);
    setSecondsLeft(COUNTDOWN_SECONDS);

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          const randomIndex = Math.random() < 0.5 ? 0 : 1;
          commitPick(choices[randomIndex]);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, choices[0], choices[1]]);

  if (!open) return null;

  const pickerPlayer = picker === 'TIE_AUTO' ? null : players[picker];
  const isFinalRound = nextRoundNumber === 3;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Kartu Takdir"
      className="fixed inset-0 z-50 bg-[#1A2238]/70 backdrop-blur-[2px] flex items-center justify-center mb-safe-overlay overflow-y-auto"
    >
      <div className="mb-surface mb-pop-in w-full max-w-md p-5 landscape:p-4 flex flex-col items-center text-center gap-4 landscape:gap-3">
        <div className="w-full flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${
              isFinalRound ? 'bg-[#D55E00] text-white' : 'bg-[#0072B2] text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isFinalRound ? 'Final' : `Ronde ${nextRoundNumber}`}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full bg-[#F6EFE2] border-2 border-[#E5DCCB] px-3 py-1 text-xs font-black text-[#1A2238] tabular-nums">
            <Timer className="w-3.5 h-3.5 text-[#D55E00]" />
            {secondsLeft}d
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <h2 className="mb-card-title text-[#1A2238]">Kartu Takdir</h2>
          <p className="text-sm font-bold text-[#4A5568]">
            {pickerPlayer ? (
              <>
                <span
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-black"
                  style={{
                    backgroundColor: pickerPlayer.color,
                    color: pickerPlayer.textColor,
                  }}
                >
                  <span aria-hidden="true">{pickerPlayer.symbol}</span>
                  {pickerPlayer.name}
                </span>{' '}
                pilih kartu untuk <span className="text-[#1A2238]">{nextGameTitle}</span>
              </>
            ) : (
              <>
                Seri! Pilih kartu untuk <span className="text-[#1A2238]">{nextGameTitle}</span>.
              </>
            )}
          </p>
        </div>

        <div className="w-full grid grid-cols-1 landscape:grid-cols-2 gap-3">
          {choices.map((cardId) => {
            const def = getTakdirDef(cardId);
            if (!def) return null;
            const isSelected = pickedId === cardId;
            const isRule = def.category === 'RULE';
            const accentBg = isRule ? '#0072B2' : '#E69F00';
            const accentLip = isRule ? '#005586' : '#B57D00';
            const accentInk = isRule ? '#FFFFFF' : '#1A2238';

            return (
              <button
                key={cardId}
                type="button"
                onClick={() => commitPick(cardId)}
                className={`w-full text-left rounded-2xl border-2 p-4 flex items-start gap-3 transition-[transform,box-shadow,border-color] active:translate-y-0.5 ${
                  isSelected
                    ? 'bg-[#FFF7E6] border-[#D55E00] shadow-[0_3px_0_#A34800]'
                    : 'bg-[#FFFBF2] border-[#E5DCCB] shadow-[0_4px_0_#D6CBB6] hover:border-[#0072B2]'
                }`}
              >
                <span
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: accentBg,
                    color: accentInk,
                    boxShadow: `0 3px 0 ${accentLip}`,
                  }}
                >
                  {renderTakdirIcon(def.iconName, 'w-5 h-5')}
                </span>
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-black text-[#1A2238] leading-tight">
                      {def.title}
                    </span>
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider"
                      style={{ backgroundColor: accentBg, color: accentInk }}
                    >
                      {def.badge}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#4A5568] leading-snug">
                    {def.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>


      </div>
    </div>
  );
};
