import type {
  KartuTakdirId,
  MiniGameId,
  Player,
  PlayerIndex,
  RoundCompletePayload,
} from '../types/game';
import { applyKartuTakdirToDelta } from './kartuTakdir';
import { shuffleArray } from './textNorm';

const COMPETITIVE_POOL: readonly MiniGameId[] = [
  'tebak_di_kepala',
  'abc_lima_dasar',
  'sambung_kata',
  'tebak_gaya',
  'bunglon',
  'tebak_gambar_tipuan',
  'tawar_rahasia',
];

const COOP_POOL: readonly MiniGameId[] = ['wavelength_coop', 'just_one_coop'];

export function isCoopGameId(gameId: MiniGameId): boolean {
  return COOP_POOL.includes(gameId);
}

/**
 * Standard Competition Ranking Points:
 * rank = 1 + count(other.raw > p.raw)
 * pts = (raw === 0 && validActions === 0) ? 0 : (4 - rank)
 * Ties share the higher rank (e.g., 3-3-1 or 3-2-2).
 */
export function computeCompetitiveMedleyPoints(
  rawScores: [number, number, number],
  validActions: [number, number, number],
  isFinalRound = false
): [number, number, number] {
  const result: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i += 1) {
    const raw = rawScores[i];
    const actions = validActions[i];
    if (raw === 0 && actions === 0) {
      result[i] = 0;
      continue;
    }
    let strictlyHigher = 0;
    for (let j = 0; j < 3; j += 1) {
      if (j !== i && rawScores[j] > raw) {
        strictlyHigher += 1;
      }
    }
    const rank = 1 + strictlyHigher;
    if (isFinalRound) {
      result[i] = rank === 1 ? 4 : rank === 2 ? 2 : 1;
    } else {
      result[i] = Math.max(1, 4 - rank);
    }
  }
  return result;
}

export type CoopTier = 'NONE' | 'SILVER' | 'GOLD';

export function computeCoopTier(
  gameId: MiniGameId,
  coopScore: number,
  coopMaxScore: number
): { tier: CoopTier; bonus: number } {
  if (coopMaxScore <= 0) return { tier: 'NONE', bonus: 0 };
  const ratio = coopScore / coopMaxScore;

  if (gameId === 'wavelength_coop') {
    if (ratio >= 0.8) return { tier: 'GOLD', bonus: 3 };
    if (ratio >= 0.6) return { tier: 'SILVER', bonus: 2 };
    return { tier: 'NONE', bonus: 0 };
  }

  // Just One Co-op (and any other future co-op default)
  if (ratio >= 0.75) return { tier: 'GOLD', bonus: 3 };
  if (ratio >= 0.5) return { tier: 'SILVER', bonus: 2 };
  return { tier: 'NONE', bonus: 0 };
}

export interface RoundMedleyDeltaOptions {
  roundIndex?: number;
  medleyPointsBefore?: [number, number, number];
  activeTakdirCard?: KartuTakdirId | null;
}

export function computeRoundMedleyDelta(
  payload: RoundCompletePayload,
  options: RoundMedleyDeltaOptions = {}
): {
  points: [number, number, number];
  coopTier?: CoopTier;
  catchUpApplied: boolean;
  takdirNote: string | null;
} {
  const isFinalRound = options.roundIndex === 2;
  const before: [number, number, number] = options.medleyPointsBefore ?? [0, 0, 0];
  let basePoints: [number, number, number];
  let coopTier: CoopTier | undefined;
  let catchUpApplied = false;

  if (payload.mode === 'COOP') {
    const { tier, bonus } = computeCoopTier(
      payload.gameId,
      payload.coopScore ?? 0,
      payload.coopMaxScore ?? 0
    );
    coopTier = tier;
    basePoints = [bonus, bonus, bonus];

    if (tier === 'GOLD' && options.medleyPointsBefore) {
      const maxPts = Math.max(before[0], before[1], before[2]);
      const minPts = Math.min(before[0], before[1], before[2]);
      if (maxPts - minPts >= 2) {
        for (let i = 0; i < 3; i += 1) {
          if (before[i] === minPts) {
            basePoints[i] += 1;
            catchUpApplied = true;
          }
        }
      }
    }
  } else {
    basePoints = computeCompetitiveMedleyPoints(
      payload.rawScores,
      payload.validActions,
      isFinalRound
    );
  }

  const applied = applyKartuTakdirToDelta({
    cardId: options.activeTakdirCard ?? null,
    basePoints,
    rawScores: payload.rawScores,
    validActions: payload.validActions,
    mode: payload.mode,
    medleyPointsBefore: before,
    isFinalRound,
  });

  return {
    points: applied.points,
    coopTier,
    catchUpApplied,
    takdirNote: applied.note,
  };
}

/**
 * Medley Queue Rule:
 * Length 3, all unique, max 1 COOP game slotted strictly in Round 1 (index 0) or Round 2 (index 1).
 * Round 3 (index 2) is ALWAYS Competitive.
 */
export function buildMedleyQueue(includeCoop = true): MiniGameId[] {
  const shuffledComp = shuffleArray(COMPETITIVE_POOL);
  if (!includeCoop) {
    return shuffledComp.slice(0, 3);
  }
  const pickedCoop = shuffleArray(COOP_POOL)[0];
  const coopSlot = Math.random() < 0.5 ? 0 : 1;
  const twoComp = shuffledComp.slice(0, 2);
  if (coopSlot === 0) {
    return [pickedCoop, twoComp[0], twoComp[1]];
  }
  return [twoComp[0], pickedCoop, twoComp[1]];
}

export interface RankedPlayerEntry {
  player: Player;
  playerIndex: PlayerIndex;
  medleyPoints: number;
  normRatio: number;
  firstPlaces: number;
  rank: number;
  isCoWinner: boolean;
}

/**
 * Deterministic Final Podium Ranking (zero RNG):
 * (1) Total medleyPoints
 * (2) Scale-invariant NormRatio = sum(raw_p / max(1, max_raw_in_round)) across Competitive rounds
 * (3) Most 1st-place Competitive finishes
 * (4) Celebrate "Juara Bersama" when still completely tied
 */
export function rankFinalPlayers(
  players: [Player, Player, Player],
  medleyPoints: [number, number, number],
  completedResults: readonly RoundCompletePayload[]
): RankedPlayerEntry[] {
  const normRatios: [number, number, number] = [0, 0, 0];
  const firstPlaces: [number, number, number] = [0, 0, 0];

  completedResults.forEach((round) => {
    if (round.mode !== 'COMPETITIVE') return;
    const maxRaw = Math.max(1, round.rawScores[0], round.rawScores[1], round.rawScores[2]);
    const rawPeak = Math.max(round.rawScores[0], round.rawScores[1], round.rawScores[2]);
    for (let i = 0; i < 3; i += 1) {
      normRatios[i] += round.rawScores[i] / maxRaw;
      if (round.rawScores[i] === rawPeak && (round.rawScores[i] > 0 || round.validActions[i] > 0)) {
        firstPlaces[i] += 1;
      }
    }
  });

  const entries: RankedPlayerEntry[] = players.map((player, i) => ({
    player,
    playerIndex: i as PlayerIndex,
    medleyPoints: medleyPoints[i],
    normRatio: normRatios[i],
    firstPlaces: firstPlaces[i],
    rank: 1,
    isCoWinner: false,
  }));

  const EPS = 1e-9;
  entries.sort((a, b) => {
    if (b.medleyPoints !== a.medleyPoints) return b.medleyPoints - a.medleyPoints;
    if (Math.abs(b.normRatio - a.normRatio) > EPS) return b.normRatio - a.normRatio;
    if (b.firstPlaces !== a.firstPlaces) return b.firstPlaces - a.firstPlaces;
    return a.playerIndex - b.playerIndex;
  });

  const isSameStanding = (a: RankedPlayerEntry, b: RankedPlayerEntry) =>
    a.medleyPoints === b.medleyPoints &&
    Math.abs(a.normRatio - b.normRatio) <= EPS &&
    a.firstPlaces === b.firstPlaces;

  entries.forEach((entry, idx) => {
    if (idx === 0) {
      entry.rank = 1;
    } else if (isSameStanding(entry, entries[idx - 1])) {
      entry.rank = entries[idx - 1].rank;
    } else {
      entry.rank = idx + 1;
    }
  });

  const winnersCount = entries.filter((e) => e.rank === 1).length;
  if (winnersCount > 1) {
    entries.forEach((e) => {
      if (e.rank === 1) e.isCoWinner = true;
    });
  }

  return entries;
}
