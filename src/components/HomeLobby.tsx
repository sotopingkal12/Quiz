import React from 'react';
import {
  ArrowRight,
  Compass,
  Eye,
  Gamepad2,
  Layers,
  Link2,
  MessageSquare,
  Palette,
  PartyPopper,
  Pencil,
  Plus,
  RotateCcw,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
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

interface GameVisual {
  bg: string;
  lip: string;
  ink: string;
  cardAccent: string;
}

const GAME_VISUALS: Record<string, GameVisual> = {
  tebak_di_kepala: { bg: '#0072B2', lip: '#005586', ink: '#FFFFFF', cardAccent: '#0072B2' },
  abc_lima_dasar: { bg: '#E69F00', lip: '#B57D00', ink: '#1A2238', cardAccent: '#C98900' },
  sambung_kata: { bg: '#009E73', lip: '#007354', ink: '#FFFFFF', cardAccent: '#009E73' },
  tebak_gaya: { bg: '#D55E00', lip: '#A34800', ink: '#FFFFFF', cardAccent: '#D55E00' },
  bunglon: { bg: '#1A2238', lip: '#0B1020', ink: '#FFFFFF', cardAccent: '#1A2238' },
  wavelength_coop: { bg: '#0F766E', lip: '#0B524C', ink: '#FFFFFF', cardAccent: '#0F766E' },
  just_one_coop: { bg: '#B45309', lip: '#853D06', ink: '#FFFFFF', cardAccent: '#B45309' },
  tebak_gambar_tipuan: { bg: '#2563EB', lip: '#1D4ED8', ink: '#FFFFFF', cardAccent: '#2563EB' },
};

const DEFAULT_VISUAL: GameVisual = {
  bg: '#0072B2',
  lip: '#005586',
  ink: '#FFFFFF',
  cardAccent: '#0072B2',
};

function renderGameIcon(iconName: string, className = 'w-6 h-6') {
  switch (iconName) {
    case 'smartphone':
      return <Smartphone className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'link':
      return <Link2 className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'eye':
      return <Eye className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'message-square':
      return <MessageSquare className={className} />;
    case 'palette':
      return <Palette className={className} />;
    default:
      return <Gamepad2 className={className} />;
  }
}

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
  const totalWordsLabel = customPacks.length > 0 ? '180+ kata' : '180 kata';

  return (
    <div className="flex flex-col gap-4 sm:gap-5 pb-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[1.6rem] bg-[#1A2238] text-white px-5 py-5 sm:px-8 sm:py-5 shadow-[0_5px_0_#0D1322] mb-pop-in">
        <div
          aria-hidden="true"
          className="absolute -right-10 -top-14 w-52 h-52 rounded-full bg-[#0072B2]/28 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute right-24 -bottom-20 w-44 h-44 rounded-full bg-[#E69F00]/12 pointer-events-none"
        />

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex flex-col gap-2 max-w-lg">
            <h1 className="mb-hero-title text-white">Ayo Main Bertiga!</h1>
            <p className="text-sm sm:text-base font-semibold text-white/85 leading-relaxed">
              Satu HP untuk 3 pemain keluarga (SD–SMP). Tanpa akun, tanpa iklan, tetap seru offline.
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold text-[#F5C754] pt-1">
              <span>{games.length} permainan</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>{totalWordsLabel}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>Sensor gerak &amp; sentuh</span>
            </div>
          </div>

          {/* Crisp offline-safe inline SVG trio illustration */}
          <div className="shrink-0 self-center sm:self-auto mb-float-slow">
            <svg
              viewBox="0 0 180 112"
              className="w-40 sm:w-44 h-auto"
              role="img"
              aria-label="Ilustrasi 3 bidak pemain MainBertiga"
            >
              {/* Soft tabletop card */}
              <rect x="10" y="14" width="160" height="90" rx="22" fill="#253050" />
              <rect x="10" y="14" width="160" height="82" rx="22" fill="#2E3C63" />
              {/* Subtle tilted deck card accent */}
              <g transform="rotate(-6 90 55)">
                <rect x="34" y="24" width="112" height="62" rx="14" fill="#FFFBF2" />
                <rect x="34" y="78" width="112" height="8" rx="4" fill="#E5DCCB" />
              </g>
              {/* Three Okabe-Ito tokens */}
              <g transform="translate(56 54)">
                <circle cx="0" cy="4" r="18" fill="#005586" />
                <circle cx="0" cy="0" r="18" fill="#0072B2" stroke="#1A2238" strokeWidth="3" />
                <circle cx="0" cy="0" r="6" fill="#FFFFFF" />
              </g>
              <g transform="translate(92 48)">
                <polygon points="0,-18 19,16 -19,16" fill="#B57D00" transform="translate(0 4)" />
                <polygon
                  points="0,-18 19,16 -19,16"
                  fill="#E69F00"
                  stroke="#1A2238"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <circle cx="0" cy="6" r="4" fill="#1A2238" />
              </g>
              <g transform="translate(128 54)">
                <polygon points="0,-18 18,0 0,18 -18,0" fill="#007354" transform="translate(0 4)" />
                <polygon
                  points="0,-18 18,0 0,18 -18,0"
                  fill="#009E73"
                  stroke="#1A2238"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <rect x="-4" y="-4" width="8" height="8" rx="1.5" fill="#FFFFFF" />
              </g>
            </svg>
          </div>
        </div>
      </section>

      {/* Top Row: Active Players + Medley Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-7 mb-surface p-4 sm:p-5 flex flex-col gap-3.5 justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm sm:text-base font-black text-[#1A2238]">
              <Users className="w-4 h-4 text-[#0072B2]" />
              <span>Pemain Aktif</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {hasAnyScore && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('tap');
                    onResetScores();
                  }}
                  className="inline-flex items-center gap-1 min-h-[40px] rounded-xl bg-[#F6EFE2] hover:bg-[#EFE6D4] px-3 text-xs font-extrabold text-[#1A2238] whitespace-nowrap transition-colors"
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
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-[#0072B2] px-3.5 text-xs font-extrabold text-white whitespace-nowrap shadow-[0_3px_0_#005586] active:translate-y-0.5 active:shadow-[0_1px_0_#005586] transition-[transform,box-shadow]"
              >
                <Pencil className="w-3.5 h-3.5" />
                Ubah Nama
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {players.map((player) => (
              <PlayerBadge key={player.id} player={player} compact />
            ))}
          </div>
        </section>

        {/* Primary Spotlight CTA: Mode Pesta Medley */}
        <button
          type="button"
          onClick={() => {
            soundEngine.unlockAudio();
            soundEngine.play('tap');
            onStartMedley();
          }}
          style={{ ['--lip' as string]: '#B57D00' }}
          className="lg:col-span-5 mb-tactile w-full rounded-[1.35rem] bg-[#E69F00] text-[#1A2238] p-5 text-left flex flex-col justify-between gap-3 touch-manipulation border-2 border-[#C98900] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_4px_0_#B57D00]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#1A2238] text-[#E69F00] flex items-center justify-center shrink-0 shadow-[0_3px_0_rgba(26,34,56,0.35)]">
              <PartyPopper className="w-6 h-6" />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-black text-[#1A2238] whitespace-nowrap pt-1">
              Main Cepat
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <div className="text-lg sm:text-xl font-black leading-tight tracking-tight">
              Mode Pesta Medley (3 Ronde)
            </div>
            <p className="text-xs sm:text-sm font-bold text-[#1A2238]/85 leading-snug">
              Acak 3 game seru · maks 1 Co-op di Ronde 1/2, Ronde 3 selalu Kompetitif.
            </p>
          </div>
        </button>
      </div>

      {/* Pack & Difficulty Controls */}
      <section className="mb-surface p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
        <div className="md:col-span-7 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-black text-[#1A2238]">
              <Layers className="w-4 h-4 text-[#0072B2]" />
              <span>Paket Kata</span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('tap');
                onOpenCustomDecks();
              }}
              className="inline-flex items-center gap-1 min-h-[38px] rounded-xl bg-[#0072B2]/10 hover:bg-[#0072B2]/18 px-3 text-xs font-extrabold text-[#0072B2] whitespace-nowrap transition-colors"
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
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-extrabold whitespace-nowrap transition-[transform,background-color,color,box-shadow] active:translate-y-0.5 ${
                    selected
                      ? 'bg-[#0072B2] text-white shadow-[0_3px_0_#005586]'
                      : 'bg-[#F6EFE2] text-[#4A5568] hover:bg-[#EFE6D4] shadow-[0_2px_0_#E5DCCB]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="md:col-span-5 flex flex-col gap-2.5">
          <span className="text-sm font-black text-[#1A2238]">Tingkat Kesulitan</span>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F6EFE2] rounded-xl">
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
                  className={`min-h-[42px] rounded-lg text-sm font-extrabold whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#1A2238] text-white shadow-[0_2px_0_#0D1322]'
                      : 'text-[#4A5568] hover:text-[#1A2238]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mini-Game Shelf */}
      <section className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-[#0072B2]" />
            <h2 className="text-xl font-black tracking-tight text-[#1A2238]">Pilih Permainan</h2>
          </div>
          <span className="text-xs font-bold text-[#4A5568] tabular-nums">
            {games.length} tersedia
          </span>
        </div>

        {games.length === 0 ? (
          <div className="mb-surface p-6 text-center flex flex-col items-center gap-2">
            <p className="text-base font-black text-[#1A2238]">Belum ada permainan tersedia</p>
            <p className="text-sm font-semibold text-[#4A5568] max-w-sm">
              Muat ulang halaman atau cek kembali konfigurasi paket kata.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch">
            {games.map((game) => {
              const visual = GAME_VISUALS[game.id] ?? DEFAULT_VISUAL;
              const isCoop = game.mode === 'COOP';
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlockAudio();
                    soundEngine.play('tap');
                    onSelectGame(game.id);
                  }}
                  style={{
                    ['--lip' as string]: '#D6CBB6',
                    ['--accent' as string]: visual.cardAccent,
                  }}
                  className="mb-game-card p-4 text-left flex flex-col h-full gap-3 touch-manipulation group"
                >
                  {/* Top row: illustrated icon tile + quiet unboxed mode text */}
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105"
                      style={{
                        backgroundColor: visual.bg,
                        color: visual.ink,
                        boxShadow: `inset 0 2px 0 rgba(255,255,255,0.24), 0 3px 0 ${visual.lip}`,
                      }}
                    >
                      {renderGameIcon(game.iconName, 'w-6 h-6')}
                    </div>

                    <span
                      className={`text-[11px] font-black whitespace-nowrap pt-0.5 ${
                        isCoop ? 'text-[#8A5F00]' : 'text-[#005586]'
                      }`}
                    >
                      {isCoop ? 'Co-op' : 'Kompetitif'}
                    </span>
                  </div>

                  {/* Body: full-width title (never squeezed by badge) + subtitle */}
                  <div className="flex flex-col gap-1 flex-1 min-w-0">
                    <span className="text-base font-black text-[#1A2238] leading-snug tracking-tight">
                      {game.title}
                    </span>
                    <p className="text-xs font-semibold text-[#4A5568] leading-relaxed">
                      {game.subtitle}
                    </p>
                  </div>

                  {/* Footer: quiet unboxed typographic metadata + subtle arrow */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFE6D4] w-full">
                    <span className="text-[11px] font-bold text-[#64748B] truncate">
                      {game.tags.join(' · ')}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#0072B2] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
