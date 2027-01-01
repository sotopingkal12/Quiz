import type { ComponentType } from 'react';

export type AgeTier = 'SD' | 'SMP';
export type DifficultyFilter = 'SD' | 'SMP' | 'ALL';
export type PlayerIndex = 0 | 1 | 2;
export type PlayerShape = 'circle' | 'triangle' | 'diamond';

export interface Player {
  id: PlayerIndex;
  name: string;
  ageTier: AgeTier;
  color: '#0072B2' | '#E69F00' | '#009E73';
  lipColor: '#005586' | '#B57D00' | '#007354';
  textColor: '#FFFFFF' | '#1A2238';
  shape: PlayerShape;
  symbol: '●' | '▲' | '◆';
  score: number;
}

export type ScreenState = 'HOME' | 'PLAYING' | 'ROUND_RESULT' | 'FINAL_PODIUM';

export type MiniGameId =
  | 'tebak_di_kepala'
  | 'abc_lima_dasar'
  | 'sambung_kata'
  | 'tebak_gaya'
  | 'bunglon'
  | 'wavelength_coop'
  | 'just_one_coop'
  | 'tebak_gambar_tipuan'
  | 'tawar_rahasia';

export interface MiniGameMeta {
  id: MiniGameId;
  title: string;
  subtitle: string;
  mode: 'COMPETITIVE' | 'COOP';
  tags: string[];
  iconName: string;
  component: ComponentType<MiniGameProps>;
}

export interface RoundCompletePayload {
  gameId: MiniGameId;
  mode: 'COMPETITIVE' | 'COOP';
  rawScores: [number, number, number];
  validActions: [number, number, number]; // prevents passive 0-action AFK rank points
  coopScore?: number;
  coopMaxScore?: number;
  summary: string;
  highlights?: { label: string; status: 'correct' | 'skip' | 'info' }[];
}

export interface MiniGameProps {
  players: [Player, Player, Player];
  turnOffset: PlayerIndex; // rotates starting player (turnOffset + step) % 3
  difficultyFilter: DifficultyFilter;
  selectedPackIds: string[];
  ageAssistEnabled: boolean; // "Bantuan Usia" per-player SD ergonomics
  isPaused: boolean;
  onPause: () => void;
  onResume: () => void;
  onRoundComplete: (payload: RoundCompletePayload) => void;
  onExitToMenu: () => void;
}

export interface PromptCard {
  id: string;
  word: string;
  display: string;
  category: string;
  ageTier: AgeTier;
  emoji: string;
  hint: string;
  choices: [string, string, string, string];
}

export interface WordPack {
  id: string;
  title: string;
  description: string;
  isBuiltIn: boolean;
  schemaVersion: number;
  items: PromptCard[];
}

export interface BunglonGrid {
  id: string;
  topic: string;
  ageTier: AgeTier;
  words: string[]; // exactly 16 words (4x4, 4 implicit sub-clusters of 4)
}

export interface WavelengthCard {
  id: string;
  leftLabel: string;
  rightLabel: string;
  ageTier: AgeTier;
}

export interface DrawfulPrompt {
  id: string;
  prompt: string;
  ageTier: AgeTier;
  decoyPool: [string, string]; // >= 2 pre-written Indonesian decoys
}

export type KartuTakdirId =
  | 'POIN_GANDA'
  | 'TAHTA_TERBALIK'
  | 'RAMPAS_MAHKOTA'
  | 'AMAN_BERSAMA'
  | 'TANGAN_LEMAH'
  | 'KABUT_RAHASIA';

export type KartuTakdirCategory = 'SCORE' | 'RULE';

export interface KartuTakdirDef {
  id: KartuTakdirId;
  title: string;
  badge: string;
  subtitle: string;
  iconName: 'Zap' | 'ArrowDownUp' | 'Crown' | 'ShieldCheck' | 'Hand' | 'EyeOff';
  category: KartuTakdirCategory;
  appliesToCompetitive: boolean;
  appliesToCoop: boolean;
}

export interface MedleyRoundMeta {
  roundIndex: number;
  points: [number, number, number];
  cardId: KartuTakdirId | null;
  takdirNote: string | null;
  catchUpApplied: boolean;
}

export interface MedleyState {
  active: boolean;
  queue: MiniGameId[]; // length 3; max 1 COOP game, NEVER in index 2 (Round 3)
  currentIndex: number;
  medleyPoints: [number, number, number];
  completedResults: RoundCompletePayload[];
  activeTakdirCard?: KartuTakdirId | null;
  takdirHistory?: (KartuTakdirId | null)[];
  pendingTakdirChoices?: [KartuTakdirId, KartuTakdirId] | null;
  pendingTakdirPicker?: PlayerIndex | 'TIE_AUTO' | null;
  lastRoundMeta?: MedleyRoundMeta | null;
}

export interface AppSettings {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  invertTilt: boolean;
  ageAssistEnabled: boolean;
}

export interface SessionState {
  schemaVersion: number;
  screen: ScreenState;
  players: [Player, Player, Player];
  difficultyFilter: DifficultyFilter;
  selectedPackIds: string[];
  selectedGame: MiniGameId | null;
  turnOffset: PlayerIndex;
  settings: AppSettings; // single source of truth for sound, vibration, tilt, age assist
  customPacks: WordPack[];
  medley: MedleyState | null;
  lastRoundResult: RoundCompletePayload | null;
  lastSavedAt: number;
}
