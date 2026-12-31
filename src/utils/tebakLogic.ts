import type { PlayerIndex } from '../types/game';

export interface TebakHistoryEntry {
  direction: 'BENAR' | 'LEWAT';
  guesserIdx: PlayerIndex;
  cardIndex: number;
}

export interface TebakTurnState {
  cardIndex: number;
  turnCorrect: number;
  turnSkip: number;
  rawScores: [number, number, number];
  validActions: [number, number, number];
  highlights: { label: string; status: 'correct' | 'skip' | 'info' }[];
  lastEntry: TebakHistoryEntry | null;
}

/** Pure helper: record a BENAR or LEWAT answer and store 1-step undo snapshot. */
export function applyTebakAnswer(
  state: TebakTurnState,
  direction: 'BENAR' | 'LEWAT',
  guesserIdx: PlayerIndex,
  highlightLabel: string
): TebakTurnState {
  const nextRaw: [number, number, number] = [...state.rawScores];
  const nextActions: [number, number, number] = [...state.validActions];
  nextActions[guesserIdx] += 1;

  let nextCorrect = state.turnCorrect;
  let nextSkip = state.turnSkip;
  let status: 'correct' | 'skip' = 'skip';

  if (direction === 'BENAR') {
    nextRaw[guesserIdx] += 1;
    nextCorrect += 1;
    status = 'correct';
  } else {
    nextSkip += 1;
    status = 'skip';
  }

  return {
    cardIndex: state.cardIndex + 1,
    turnCorrect: nextCorrect,
    turnSkip: nextSkip,
    rawScores: nextRaw,
    validActions: nextActions,
    highlights: [...state.highlights, { label: highlightLabel, status }],
    lastEntry: { direction, guesserIdx, cardIndex: state.cardIndex },
  };
}

/** Pure helper: undo the single most recent answer inside the current turn. */
export function undoLastTebakAnswer(state: TebakTurnState): TebakTurnState {
  if (!state.lastEntry) return state;

  const { direction, guesserIdx, cardIndex } = state.lastEntry;
  const nextRaw: [number, number, number] = [...state.rawScores];
  const nextActions: [number, number, number] = [...state.validActions];
  nextActions[guesserIdx] = Math.max(0, nextActions[guesserIdx] - 1);

  let nextCorrect = state.turnCorrect;
  let nextSkip = state.turnSkip;

  if (direction === 'BENAR') {
    nextRaw[guesserIdx] = Math.max(0, nextRaw[guesserIdx] - 1);
    nextCorrect = Math.max(0, nextCorrect - 1);
  } else {
    nextSkip = Math.max(0, nextSkip - 1);
  }

  return {
    cardIndex,
    turnCorrect: nextCorrect,
    turnSkip: nextSkip,
    rawScores: nextRaw,
    validActions: nextActions,
    highlights: state.highlights.slice(0, Math.max(0, state.highlights.length - 1)),
    lastEntry: null,
  };
}
