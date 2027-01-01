import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Download,
  Eye,
  Gamepad2,
  Gavel,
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
  X,
} from 'lucide-react';
import type { DifficultyFilter, MiniGameId, MiniGameMeta, Player, WordPack } from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from './PlayerBadge';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PWA_DISMISS_KEY = 'mb_pwa_banner_dismissed';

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
  tawar_rahasia: { bg: '#7C3AED', lip: '#5B21B6', ink: '#FFFFFF', cardAccent: '#7C3AED' },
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
    case 'gavel':
      return <Gavel className={className} />;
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
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  });
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(PWA_DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia?.('(display-mode: standalone)');
    const onDisplayChange = () => {
      if (mql?.matches) {
        setIsStandalone(true);
        setInstallPrompt(null);
      }
    };
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsStandalone(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    mql?.addEventListener?.('change', onDisplayChange);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      mql?.removeEventListener?.('change', onDisplayChange);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    soundEngine.play('tap');
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    } catch {
      // Ignore if prompt cannot be shown
    }
  };

  const handleDismissInstall = () => {
    soundEngine.play('tap');
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem(PWA_DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };
  const allPackChips = [
    ...STARTER_PACK_CHIPS,
    ...customPacks.map((p) => ({ id: p.id, label: p.title })),
  ];
  const totalWordsLabel = customPacks.length > 0 ? '180+ kata' : '180 kata';

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Compact Mobile Hero Card */}
      <section className="relative overflow-hidden rounded-[1.5rem] bg-[#1A2238] text-white px-4 py-4 shadow-[0_4px_0_#0D1322] mb-pop-in">
        <div
          aria-hidden="true"
          className="absolute -right-10 -top-12 w-36 h-36 rounded-full bg-[#0072B2]/30 pointer-events-none"
        />
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <h1 className="mb-hero-title text-white">Main Bertiga!</h1>
            <p className="text-xs font-semibold text-white/85 leading-snug">
              3 pemain · 1 HP · Offline
            </p>
            <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-bold text-[#F5C754] pt-0.5">
              <span>{games.length} game</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>{totalWordsLabel}</span>
            </div>
          </div>

          {/* Crisp offline-safe inline SVG trio illustration */}
          <svg
            viewBox="0 0 180 112"
            className="w-24 h-auto shrink-0 mb-float-slow"
            role="img"
            aria-label="Ilustrasi 3 bidak pemain MainBertiga"
          >
            <rect x="10" y="14" width="160" height="90" rx="22" fill="#253050" />
            <rect x="10" y="14" width="160" height="82" rx="22" fill="#2E3C63" />
            <g transform="rotate(-6 90 55)">
              <rect x="34" y="24" width="112" height="62" rx="14" fill="#FFFBF2" />
              <rect x="34" y="78" width="112" height="8" rx="4" fill="#E5DCCB" />
            </g>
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
      </section>

      {/* Active Players */}
      <section className="mb-surface p-3.5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-black text-[#1A2238]">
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
                className="inline-flex items-center gap-1 min-h-[44px] rounded-xl bg-[#F6EFE2] px-3 text-xs font-extrabold text-[#1A2238] whitespace-nowrap"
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
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl bg-[#0072B2] px-3.5 text-xs font-extrabold text-white whitespace-nowrap shadow-[0_3px_0_#005586] active:translate-y-0.5 active:shadow-[0_1px_0_#005586] transition-[transform,box-shadow]"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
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
        className="mb-tactile w-full min-h-[68px] rounded-[1.35rem] bg-[#E69F00] text-[#1A2238] px-4 py-3.5 text-left flex items-center gap-3 touch-manipulation border-2 border-[#C98900] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_4px_0_#B57D00]"
      >
        <div className="w-12 h-12 rounded-2xl bg-[#1A2238] text-[#E69F00] flex items-center justify-center shrink-0">
          <PartyPopper className="w-6 h-6" />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-base font-black tracking-tight">Medley 3 Ronde</div>
          <div className="text-xs font-bold text-[#1A2238]/85 mt-0.5">
            3 game acak beruntun
          </div>
        </div>
        <ArrowRight className="w-5 h-5 shrink-0" />
      </button>

      {/* 2-Column Mobile Game Shelf (thumb-friendly, fast scan) */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-[#0072B2]" />
            <h2 className="text-lg font-black tracking-tight text-[#1A2238]">Pilih Permainan</h2>
          </div>
          <span className="text-xs font-bold text-[#4A5568] tabular-nums">
            {games.length} game
          </span>
        </div>

        <div className="grid grid-cols-2 landscape:grid-cols-3 gap-3 items-stretch">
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
                className="mb-game-card p-3.5 text-left flex flex-col h-full gap-2.5 touch-manipulation"
              >
                <div className="flex items-start justify-between gap-1.5 w-full">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: visual.bg,
                      color: visual.ink,
                      boxShadow: `inset 0 2px 0 rgba(255,255,255,0.24), 0 3px 0 ${visual.lip}`,
                    }}
                  >
                    {renderGameIcon(game.iconName, 'w-5 h-5')}
                  </div>

                  <span
                    className={`text-[10px] font-black whitespace-nowrap pt-0.5 ${
                      isCoop ? 'text-[#8A5F00]' : 'text-[#005586]'
                    }`}
                  >
                    {isCoop ? 'Co-op' : 'Lawan'}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                  <span className="text-sm font-black text-[#1A2238] leading-snug tracking-tight">
                    {game.title}
                  </span>
                  <p className="text-[11px] font-semibold text-[#4A5568] leading-snug line-clamp-1">
                    {game.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Chrome PWA Install Banner (auto-hidden when already installed) */}
      {!isStandalone && !bannerDismissed && installPrompt && (
        <section
          aria-label="Pasang aplikasi MainBertiga di HP"
          className="mb-surface p-3.5 border-2 border-[#0072B2]/25 bg-[#F0F7FC] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#0072B2] text-white flex items-center justify-center shrink-0 shadow-[0_2px_0_#005586]">
              <Download className="w-5 h-5" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-black text-[#1A2238] leading-tight">
                Pasang Aplikasi
              </span>
              <span className="text-xs font-semibold text-[#4A5568] leading-snug">
                Layar penuh &amp; offline.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#0072B2] text-white text-xs font-black shadow-[0_3px_0_#005586] active:translate-y-0.5 whitespace-nowrap"
            >
              Pasang
            </button>
            <button
              type="button"
              onClick={handleDismissInstall}
              aria-label="Tutup ajakan pasang aplikasi"
              className="min-w-[40px] min-h-[44px] rounded-xl text-[#64748B] hover:bg-black/5 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Pack & Difficulty Controls (Thumb-accessible below game shelf) */}
      <section className="mb-surface p-3.5 flex flex-col gap-3.5">
        <div className="flex flex-col gap-2">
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
              className="inline-flex items-center gap-1 min-h-[44px] rounded-xl bg-[#0072B2]/10 px-3 text-xs font-extrabold text-[#0072B2] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Baru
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
                  className={`min-h-[48px] px-4 rounded-xl text-sm font-extrabold whitespace-nowrap transition-[transform,background-color,color,box-shadow] active:translate-y-0.5 ${
                    selected
                      ? 'bg-[#0072B2] text-white shadow-[0_3px_0_#005586]'
                      : 'bg-[#F6EFE2] text-[#4A5568] shadow-[0_2px_0_#E5DCCB]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-black text-[#1A2238]">Level</span>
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
                  className={`min-h-[48px] rounded-lg text-sm font-extrabold whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#1A2238] text-white shadow-[0_2px_0_#0D1322]'
                      : 'text-[#4A5568]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
