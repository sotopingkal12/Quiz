import React from 'react';
import { Gamepad2, Layers, PartyPopper, Pencil, Plus, RotateCcw, Users } from 'lucide-react';
import type { DifficultyFilter, MiniGameId, MiniGameMeta, Player, WordPack } from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from './PlayerBadge';

export interface HomeLobbyProps {
  players: [Player, Player, Player];
  difficultyFilter: DifficultyFilter;
  selectedPackIds: string[];
  customPacks: WordPack[];
  games: MiniGameMeta[];
  onEditPlayers: () => void;
  onResetScores: () => void;
  onSetDifficulty: (filter: DifficultyFilter) => void;
  onTogglePack: (packId: string) => void;
  onOpenCustomDecks: () => void;
  onStartMedley: () => void;
  onSelectGame: (gameId: MiniGameId) => void;
}

const STARTER_PACK_CHIPS: readonly { id: string; label: string }[] = [
  { id: 'hewan', label: 'Hewan' },
  { id: 'makanan', label: 'Makanan' },
  { id: 'sehari_hari', label: 'Sehari-hari' },
];

const DIFFICULTY_OPTIONS: readonly { value: DifficultyFilter; label: string }[] = [
  { value: 'ALL', label: 'Campuran' },
  { value: 'SD', label: 'SD' },
  { value: 'SMP', label: 'SMP' },
];

export const HomeLobby: React.FC<HomeLobbyProps> = ({
  players,
  difficultyFilter,
  selectedPackIds,
  customPacks,
  games,
  onEditPlayers,
  onResetScores,
  onSetDifficulty,
  onTogglePack,
  onOpenCustomDecks,
  onStartMedley,
  onSelectGame,
}) => {
  const hasAnyScore = players.some((p) => p.score > 0);
  const allPackChips = [
    ...STARTER_PACK_CHIPS,
    ...customPacks.map((p) => ({ id: p.id, label: p.title })),
  ];

  return (
    <div className="flex flex-col gap-5 pb-6">
      {/* Hero intro */}
      <section className="text-center flex flex-col items-center gap-1 pt-1">
        <h1 className="mb-card-title text-[#1A2238]">Ayo Main Bertiga!</h1>
        <p className="text-sm font-semibold text-[#4A5568] max-w-sm">
          1 HP untuk 3 pemain keluarga (SD–SMP). Tanpa akun, tanpa iklan, tetap seru offline.
        </p>
      </section>

      {/* 3-Player Strip */}
      <section className="mb-surface p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-black text-[#1A2238]">
            <Users className="w-4 h-4 text-[#0072B2]" />
            <span>Pemain Aktif</span>
          </div>
          <div className="flex items-center gap-2">
            {hasAnyScore && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('tap');
                  onResetScores();
                }}
                className="inline-flex items-center gap-1 rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] px-2.5 py-1.5 text-xs font-extrabold text-[#4A5568]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.play('tap');
                onEditPlayers();
              }}
              className="inline-flex items-center gap-1 rounded-xl border-2 border-[#0072B2] bg-[#0072B2] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              <Pencil className="w-3.5 h-3.5" />
              Ubah Nama
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {players.map((player) => (
            <PlayerBadge key={player.id} player={player} compact />
          ))}
        </div>
      </section>

      {/* Mode Pesta Medley CTA */}
      <button
        type="button"
        onClick={() => {
          soundEngine.unlockAudio();
          soundEngine.play('tap');
          onStartMedley();
        }}
        style={{ ['--lip' as string]: '#B57D00' }}
        className="mb-tactile w-full rounded-2xl bg-[#E69F00] text-[#1A2238] px-5 py-4 text-left flex items-center gap-3.5 touch-manipulation"
      >
        <div className="w-12 h-12 rounded-xl bg-white/90 text-[#1A2238] flex items-center justify-center shrink-0">
          <PartyPopper className="w-6 h-6" />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-base font-black">Mode Pesta Medley (3 Ronde)</div>
          <div className="text-xs font-bold opacity-85 mt-0.5">
            Acak 3 game seru • maks 1 Co-op di Ronde 1/2, Ronde 3 selalu Kompetitif!
          </div>
        </div>
      </button>

      {/* Pack & Difficulty Controls */}
      <section className="mb-surface p-4 flex flex-col gap-3.5">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A5568] uppercase tracking-wide">
              <Layers className="w-4 h-4 text-[#0072B2]" />
              <span>Pilih Paket Kata</span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('tap');
                onOpenCustomDecks();
              }}
              className="inline-flex items-center gap-1 rounded-xl border-2 border-[#0072B2]/40 bg-[#0072B2]/10 px-2.5 py-1 text-xs font-extrabold text-[#0072B2]"
            >
              <Plus className="w-3.5 h-3.5" />
              Deck Sendiri
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {allPackChips.map((chip) => {
              const selected = selectedPackIds.includes(chip.id);
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    soundEngine.play('tap');
                    onTogglePack(chip.id);
                  }}
                  className={`min-h-[42px] px-3.5 rounded-xl text-sm font-extrabold border-2 transition-colors ${
                    selected
                      ? 'bg-[#0072B2] border-[#005586] text-white'
                      : 'bg-[#FFFBF2] border-[#E2E8F0] text-[#4A5568]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-extrabold text-[#4A5568] uppercase tracking-wide">
            Tingkat Kesulitan
          </span>
          <div className="grid grid-cols-3 gap-2">
            {DIFFICULTY_OPTIONS.map((opt) => {
              const selected = difficultyFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    soundEngine.play('tap');
                    onSetDifficulty(opt.value);
                  }}
                  className={`min-h-[44px] rounded-xl text-sm font-extrabold border-2 transition-colors ${
                    selected
                      ? 'bg-[#1A2238] border-[#1A2238] text-white'
                      : 'bg-[#FFFBF2] border-[#E2E8F0] text-[#4A5568]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mini-Game Grid (reads src/games/registry.ts) */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Gamepad2 className="w-5 h-5 text-[#0072B2]" />
          <h2 className="text-lg font-black text-[#1A2238]">Pilih Permainan</h2>
        </div>

        {games.length === 0 ? (
          <div className="mb-surface p-6 text-center flex flex-col items-center gap-2">
            <p className="text-base font-black text-[#1A2238]">
              Lobi &amp; Komponen Siap (Fase 1B)
            </p>
            <p className="text-sm font-semibold text-[#4A5568] max-w-sm">
              Daftar permainan masih kosong karena mini-game &amp; paket kata akan ditambahkan pada{' '}
              <strong>Fase 1C</strong>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {games.map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => {
                  soundEngine.unlockAudio();
                  soundEngine.play('tap');
                  onSelectGame(game.id);
                }}
                style={{ ['--lip' as string]: '#CBD5E1' }}
                className="mb-tactile mb-surface p-4 text-left flex flex-col gap-2 touch-manipulation"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-black text-[#1A2238]">{game.title}</span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold shrink-0 ${
                      game.mode === 'COOP'
                        ? 'bg-[#E69F00] text-[#1A2238]'
                        : 'bg-[#0072B2] text-white'
                    }`}
                  >
                    {game.mode === 'COOP' ? 'Co-op' : 'Kompetitif'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#4A5568]">{game.subtitle}</p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
