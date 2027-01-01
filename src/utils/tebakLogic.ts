import type { PlayerIndex } from '../types/game';

export interface TebakHistoryEntry {
  direction: 'BENAR' | 'LEWAT';
  guesserIdx: PlayerIndex;
  cardIndex: number;
  prevRawScore: number;
  prevValidActions: number;
  prevTurnCorrect: number;
  prevTurnSkip: number;
  prevStreak: number;
  prevBestStreak: number;
  prevGraceSkipsLeft: number;
  prevStreakBonusCount: number;
  bonusAwarded: boolean;
  penaltyApplied: boolean;
}

export interface TebakTurnState {
  cardIndex: number;
  turnCorrect: number;
  turnSkip: number;
  streak: number;
  bestStreak: number;
  graceSkipsLeft: number;
  streakBonusCount: number;
  rawScores: [number, number, number];
  validActions: [number, number, number];
  highlights: { label: string; status: 'correct' | 'skip' | 'info' }[];
  lastEntry: TebakHistoryEntry | null;
}

/** Pure factory: initialize turn state with free-skip budget (2 for SD, 1 otherwise). */
export function createInitialTebakTurnState(isSD = false): TebakTurnState {
  return {
    cardIndex: 0,
    turnCorrect: 0,
    turnSkip: 0,
    streak: 0,
    bestStreak: 0,
    graceSkipsLeft: isSD ? 2 : 1,
    streakBonusCount: 0,
    rawScores: [0, 0, 0],
    validActions: [0, 0, 0],
    highlights: [],
    lastEntry: null,
  };
}

/** Pure helper: record a BENAR or LEWAT answer with Taruhan Kilat streak/grace-skip rules and 1-step undo snapshot. */
export function applyTebakAnswer(
  state: TebakTurnState,
  direction: 'BENAR' | 'LEWAT',
  guesserIdx: PlayerIndex,
  highlightLabel: string
): TebakTurnState {
  const prevRawScore = state.rawScores[guesserIdx];
  const prevValidActions = state.validActions[guesserIdx];

  const nextRaw: [number, number, number] = [...state.rawScores];
  const nextActions: [number, number, number] = [...state.validActions];
  nextActions[guesserIdx] += 1;

  let nextCorrect = state.turnCorrect;
  let nextSkip = state.turnSkip;
  let nextStreak = state.streak;
  let nextBestStreak = state.bestStreak;
  let nextGraceSkipsLeft = state.graceSkipsLeft;
  let nextStreakBonusCount = state.streakBonusCount;
  let bonusAwarded = false;
  let penaltyApplied = false;
  let status: 'correct' | 'skip' = 'skip';

  if (direction === 'BENAR') {
    nextCorrect += 1;
    const rawStreak = state.streak + 1;
    nextBestStreak = Math.max(state.bestStreak, rawStreak);
    if (rawStreak >= 3) {
      bonusAwarded = true;
      nextStreakBonusCount += 1;
      nextRaw[guesserIdx] += 2; // +1 base +1 streak bonus
      nextStreak = 0; // reset streak after claiming bonus
    } else {
      nextRaw[guesserIdx] += 1;
      nextStreak = rawStreak;
    }
    status = 'correct';
  } else {
    nextSkip += 1;
    nextStreak = 0;
    if (state.graceSkipsLeft > 0) {
      nextGraceSkipsLeft = state.graceSkipsLeft - 1;
    } else {
      nextRaw[guesserIdx] = Math.max(0, nextRaw[guesserIdx] - 1);
      penaltyApplied = true;
    }
    status = 'skip';
  }

  return {
    cardIndex: state.cardIndex + 1,
    turnCorrect: nextCorrect,
    turnSkip: nextSkip,
    streak: nextStreak,
    bestStreak: nextBestStreak,
    graceSkipsLeft: nextGraceSkipsLeft,
    streakBonusCount: nextStreakBonusCount,
    rawScores: nextRaw,
    validActions: nextActions,
    highlights: [...state.highlights, { label: highlightLabel, status }],
    lastEntry: {
      direction,
      guesserIdx,
      cardIndex: state.cardIndex,
      prevRawScore,
      prevValidActions,
      prevTurnCorrect: state.turnCorrect,
      prevTurnSkip: state.turnSkip,
      prevStreak: state.streak,
      prevBestStreak: state.bestStreak,
      prevGraceSkipsLeft: state.graceSkipsLeft,
      prevStreakBonusCount: state.streakBonusCount,
      bonusAwarded,
      penaltyApplied,
    },
  };
}

/** Pure helper: completely revert the single most recent answer inside the current turn. */
export function undoLastTebakAnswer(state: TebakTurnState): TebakTurnState {
  if (!state.lastEntry) return state;

  const {
    guesserIdx,
    cardIndex,
    prevRawScore,
    prevValidActions,
    prevTurnCorrect,
    prevTurnSkip,
    prevStreak,
    prevBestStreak,
    prevGraceSkipsLeft,
    prevStreakBonusCount,
  } = state.lastEntry;

  const nextRaw: [number, number, number] = [...state.rawScores];
  const nextActions: [number, number, number] = [...state.validActions];
  nextRaw[guesserIdx] = prevRawScore;
  nextActions[guesserIdx] = prevValidActions;

  return {
    cardIndex,
    turnCorrect: prevTurnCorrect,
    turnSkip: prevTurnSkip,
    streak: prevStreak,
    bestStreak: prevBestStreak,
    graceSkipsLeft: prevGraceSkipsLeft,
    streakBonusCount: prevStreakBonusCount,
    rawScores: nextRaw,
    validActions: nextActions,
    highlights: state.highlights.slice(0, Math.max(0, state.highlights.length - 1)),
    lastEntry: null,
  };
}
