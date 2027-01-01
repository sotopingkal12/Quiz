import type { PlayerIndex } from '../types/game';

export type BidCard = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type PrizeCard = -2 | -1 | 1 | 2 | 3 | 4;

export const TAWAR_INITIAL_HAND: readonly BidCard[] = [1, 2, 3, 4, 5, 6, 7];

/**
 * 7-card prize deck: +1, +2, +2, +3, +4, and two Zonk cards (-2, -1).
 */
export const TAWAR_PRIZE_DECK: readonly PrizeCard[] = [1, 2, 2, 3, 4, -2, -1];

export const TAWAR_TOTAL_ROUNDS = TAWAR_PRIZE_DECK.length;

export type TawarResolutionKind =
  | 'ALL_DIFFERENT_POSITIVE'
  | 'ALL_DIFFERENT_ZONK'
  | 'TWO_TIE_CANCEL_POSITIVE'
  | 'TWO_TIE_CANCEL_ZONK'
  | 'THREE_TIE_ROLLOVER';

export interface TawarRoundResult {
  kind: TawarResolutionKind;
  bids: [BidCard, BidCard, BidCard];
  currentPrize: PrizeCard;
  jackpotBefore: number;
  effectivePrize: number;
  jackpotAfter: number;
  canceledPlayers: PlayerIndex[];
  affectedPlayers: PlayerIndex[];
  scoreDeltas: [number, number, number];
  scoresBefore: [number, number, number];
  scoresAfter: [number, number, number];
  positiveWinsIncrement: [number, number, number];
  positiveWinsAfter: [number, number, number];
  summary: string;
}

export interface TawarStandingEntry {
  playerIndex: PlayerIndex;
  score: number;
  positiveWins: number;
  rank: number;
}

export function createPrizeDeck(rng: () => number = Math.random): PrizeCard[] {
  const deck: PrizeCard[] = [...TAWAR_PRIZE_DECK];
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function applyScoreFloor(currentScore: number, delta: number): number {
  return Math.max(0, currentScore + delta);
}

export function getRemainingCards(usedCards: readonly BidCard[]): BidCard[] {
  const usedSet = new Set<BidCard>(usedCards);
  return TAWAR_INITIAL_HAND.filter((card) => !usedSet.has(card));
}

function getBidGroups(bids: readonly [BidCard, BidCard, BidCard]): Map<BidCard, PlayerIndex[]> {
  const groups = new Map<BidCard, PlayerIndex[]>();
  for (let i = 0; i < 3; i += 1) {
    const pIdx = i as PlayerIndex;
    const card = bids[pIdx];
    const existing = groups.get(card);
    if (existing) {
      existing.push(pIdx);
    } else {
      groups.set(card, [pIdx]);
    }
  }
  return groups;
}

export function resolveTawarRound(params: {
  bids: [BidCard, BidCard, BidCard];
  currentPrize: PrizeCard;
  jackpotBefore: number;
  scoresBefore: [number, number, number];
  positiveWinsBefore: [number, number, number];
  playerNames?: [string, string, string];
}): TawarRoundResult {
  const {
    bids,
    currentPrize,
    jackpotBefore,
    scoresBefore,
    positiveWinsBefore,
    playerNames = ['Pemain 1', 'Pemain 2', 'Pemain 3'],
  } = params;

  const isPositive = currentPrize > 0;
  const safeJackpot = Math.max(0, jackpotBefore);
  const effectivePrize = isPositive ? currentPrize + safeJackpot : currentPrize;

  const groups = getBidGroups(bids);
  const groupCount = groups.size;

  const scoreDeltas: [number, number, number] = [0, 0, 0];
  const positiveWinsIncrement: [number, number, number] = [0, 0, 0];
  let canceledPlayers: PlayerIndex[] = [];
  let affectedPlayers: PlayerIndex[] = [];
  let jackpotAfter = safeJackpot;
  let kind: TawarResolutionKind;
  let summary: string;

  if (groupCount === 1) {
    kind = 'THREE_TIE_ROLLOVER';
    canceledPlayers = [0, 1, 2];
    affectedPlayers = [];
    jackpotAfter = isPositive ? safeJackpot + currentPrize : safeJackpot;
    summary = isPositive
      ? `Semua kembar (${bids[0]})! Hadiah +${currentPrize} hangus & digulirkan jadi Jackpot +${jackpotAfter} di ronde berikut.`
      : `Semua kembar (${bids[0]})! Zonk ${currentPrize} dibatalkan semua pemain. Jackpot tetap +${jackpotAfter}.`;
  } else if (groupCount === 2) {
    let tiedPair: PlayerIndex[] = [];
    let lonePlayer: PlayerIndex = 0;

    for (const players of groups.values()) {
      if (players.length === 2) {
        tiedPair = players;
      } else if (players.length === 1) {
        lonePlayer = players[0];
      }
    }

    canceledPlayers = tiedPair;

    if (isPositive) {
      kind = 'TWO_TIE_CANCEL_POSITIVE';
      affectedPlayers = [lonePlayer];
      scoreDeltas[lonePlayer] = effectivePrize;
      positiveWinsIncrement[lonePlayer] = 1;
      jackpotAfter = 0;
      summary = `Kembar = Hangus! ${playerNames[tiedPair[0]]} & ${playerNames[tiedPair[1]]} batal. ${playerNames[lonePlayer]} menang +${effectivePrize}!`;
    } else {
      kind = 'TWO_TIE_CANCEL_ZONK';
      affectedPlayers = [...tiedPair];
      scoreDeltas[tiedPair[0]] = -1;
      scoreDeltas[tiedPair[1]] = -1;
      jackpotAfter = safeJackpot;
      summary = `Kembar di Zonk! ${playerNames[tiedPair[0]]} & ${playerNames[tiedPair[1]]} masing-masing kena -1. ${playerNames[lonePlayer]} aman!`;
    }
  } else {
    if (isPositive) {
      kind = 'ALL_DIFFERENT_POSITIVE';
      let winner: PlayerIndex = 0;
      if (bids[1] > bids[winner]) winner = 1;
      if (bids[2] > bids[winner]) winner = 2;

      affectedPlayers = [winner];
      scoreDeltas[winner] = effectivePrize;
      positiveWinsIncrement[winner] = 1;
      jackpotAfter = 0;
      summary = `Semua beda! ${playerNames[winner]} (kartu ${bids[winner]}) tertinggi & menang +${effectivePrize}!`;
    } else {
      kind = 'ALL_DIFFERENT_ZONK';
      let loser: PlayerIndex = 0;
      if (bids[1] < bids[loser]) loser = 1;
      if (bids[2] < bids[loser]) loser = 2;

      affectedPlayers = [loser];
      scoreDeltas[loser] = effectivePrize;
      jackpotAfter = safeJackpot;
      summary = `Semua beda di Zonk! ${playerNames[loser]} (kartu ${bids[loser]}) terendah & kena ${effectivePrize}.`;
    }
  }

  const scoresAfter: [number, number, number] = [
    applyScoreFloor(scoresBefore[0], scoreDeltas[0]),
    applyScoreFloor(scoresBefore[1], scoreDeltas[1]),
    applyScoreFloor(scoresBefore[2], scoreDeltas[2]),
  ];

  const positiveWinsAfter: [number, number, number] = [
    positiveWinsBefore[0] + positiveWinsIncrement[0],
    positiveWinsBefore[1] + positiveWinsIncrement[1],
    positiveWinsBefore[2] + positiveWinsIncrement[2],
  ];

  return {
    kind,
    bids: [bids[0], bids[1], bids[2]],
    currentPrize,
    jackpotBefore: safeJackpot,
    effectivePrize,
    jackpotAfter,
    canceledPlayers,
    affectedPlayers,
    scoreDeltas,
    scoresBefore: [scoresBefore[0], scoresBefore[1], scoresBefore[2]],
    scoresAfter,
    positiveWinsIncrement,
    positiveWinsAfter,
    summary,
  };
}

export function rankTawarPlayers(
  scores: readonly [number, number, number],
  positiveWins: readonly [number, number, number]
): TawarStandingEntry[] {
  const entries: TawarStandingEntry[] = [0, 1, 2].map((i) => ({
    playerIndex: i as PlayerIndex,
    score: scores[i],
    positiveWins: positiveWins[i],
    rank: 1,
  }));

  entries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.positiveWins !== a.positiveWins) return b.positiveWins - a.positiveWins;
    return a.playerIndex - b.playerIndex;
  });

  entries.forEach((entry, idx) => {
    if (idx === 0) {
      entry.rank = 1;
      return;
    }
    const prev = entries[idx - 1];
    if (entry.score === prev.score && entry.positiveWins === prev.positiveWins) {
      entry.rank = prev.rank;
    } else {
      entry.rank = idx + 1;
    }
  });

  return entries;
}
