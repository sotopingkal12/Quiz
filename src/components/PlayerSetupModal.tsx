import React, { useEffect, useState } from 'react';
import { Users, X } from 'lucide-react';
import type { AgeTier, Player } from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import { TactileButton } from './TactileButton';

export interface PlayerSetupModalProps {
  open: boolean;
  players: [Player, Player, Player];
  onClose: () => void;
  onSave: (updated: { name: string; ageTier: AgeTier }[]) => void;
}

export const PlayerSetupModal: React.FC<PlayerSetupModalProps> = ({
  open,
  players,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<{ name: string; ageTier: AgeTier }[]>(() =>
    players.map((p) => ({ name: p.name, ageTier: p.ageTier }))
  );

  useEffect(() => {
    if (open) {
      setDraft(players.map((p) => ({ name: p.name, ageTier: p.ageTier })));
    }
  }, [open, players]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.unlockAudio();
    soundEngine.play('correct');
    onSave(
      draft.map((item, idx) => ({
        name: item.name.trim().slice(0, 18) || players[idx].name,
        ageTier: item.ageTier,
      }))
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-setup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2238]/60 p-4 mb-safe-overlay"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md mb-surface p-5 landscape:p-4 flex flex-col gap-4 landscape:gap-3 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-[#0072B2]" />
            <h2 id="player-setup-title" className="text-xl font-black text-[#1A2238]">
              Atur 3 Pemain
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('tap');
              onClose();
            }}
            aria-label="Tutup pengaturan pemain"
            className="min-w-[48px] min-h-[48px] rounded-xl bg-[#FFFBF2] border-2 border-[#E2E8F0] flex items-center justify-center text-[#1A2238]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {players.map((player, idx) => (
            <div
              key={player.id}
              className="rounded-2xl border-2 border-[#E2E8F0] bg-[#FFFBF2] p-3 flex flex-col gap-2.5"
            >
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-base shrink-0"
                  style={{
                    backgroundColor: player.color,
                    color: player.textColor,
                    boxShadow: `0 2px 0 ${player.lipColor}`,
                  }}
                >
                  {player.symbol}
                </span>
                <label htmlFor={`player-name-${idx}`} className="sr-only">
                  Nama Pemain {idx + 1}
                </label>
                <input
                  id={`player-name-${idx}`}
                  type="text"
                  maxLength={18}
                  value={draft[idx]?.name ?? ''}
                  onChange={(e) => {
                    const value = e.target.value;
                    setDraft((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: value } : item))
                    );
                  }}
                  placeholder={`Pemain ${idx + 1}`}
                  className="flex-1 min-w-0 min-h-[48px] rounded-xl border-2 border-[#E2E8F0] bg-white px-3 font-extrabold text-[#1A2238]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['SD', 'SMP'] as const).map((tier) => {
                  const selected = draft[idx]?.ageTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        soundEngine.play('tap');
                        setDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, ageTier: tier } : item))
                        );
                      }}
                      className={`min-h-[44px] rounded-xl text-sm font-extrabold border-2 transition-colors ${
                        selected
                          ? 'bg-[#1A2238] border-[#1A2238] text-white'
                          : 'bg-white border-[#E2E8F0] text-[#4A5568]'
                      }`}
                    >
                      {tier === 'SD' ? 'SD (7–11 thn)' : 'SMP (12–15 thn)'}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <TactileButton variant="neutral" onClick={onClose}>
            Batal
          </TactileButton>
          <TactileButton variant="primary" type="submit">
            Simpan
          </TactileButton>
        </div>
      </form>
    </div>
  );
};
