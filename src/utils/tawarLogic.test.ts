import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyScoreFloor,
  createPrizeDeck,
  getRemainingCards,
  rankTawarPlayers,
  resolveTawarRound,
  TAWAR_PRIZE_DECK,
} from './tawarLogic';

test('createPrizeDeck contains exact 7 cards (+1,+2,+2,+3,+4,-2,-1) and supports deterministic RNG', () => {
  const seeded = () => 0.42;
  const deckA = createPrizeDeck(seeded);
  const deckB = createPrizeDeck(seeded);

  assert.equal(deckA.length, 7);
  assert.deepEqual(deckA, deckB);
  assert.deepEqual(
    [...deckA].sort((a, b) => a - b),
    [...TAWAR_PRIZE_DECK].sort((a, b) => a - b)
  );
});

test('all 3 different on positive prize awards highest bid plus jackpot', () => {
  const result = resolveTawarRound({
    bids: [2, 6, 4],
    currentPrize: 3,
    jackpotBefore: 2,
    scoresBefore: [1, 1, 1],
    positiveWinsBefore: [0, 1, 0],
    playerNames: ['Ayu', 'Bima', 'Cici'],
  });

  assert.equal(result.kind, 'ALL_DIFFERENT_POSITIVE');
  assert.equal(result.effectivePrize, 5);
  assert.equal(result.jackpotAfter, 0);
  assert.deepEqual(result.affectedPlayers, [1]);
  assert.deepEqual(result.canceledPlayers, []);
  assert.deepEqual(result.scoreDeltas, [0, 5, 0]);
  assert.deepEqual(result.scoresAfter, [1, 6, 1]);
  assert.deepEqual(result.positiveWinsAfter, [0, 2, 0]);
});

test('all 3 different on Zonk assigns penalty to lowest bid and preserves jackpot', () => {
  const result = resolveTawarRound({
    bids: [5, 1, 3],
    currentPrize: -2,
    jackpotBefore: 3,
    scoresBefore: [4, 4, 4],
    positiveWinsBefore: [1, 0, 1],
  });

  assert.equal(result.kind, 'ALL_DIFFERENT_ZONK');
  assert.equal(result.jackpotAfter, 3);
  assert.deepEqual(result.affectedPlayers, [1]);
  assert.deepEqual(result.scoreDeltas, [0, -2, 0]);
  assert.deepEqual(result.scoresAfter, [4, 2, 4]);
});

test('2-tie-cancel on positive prize cancels tied pair and awards 3rd player including jackpot', () => {
  const result = resolveTawarRound({
    bids: [7, 2, 7],
    currentPrize: 2,
    jackpotBefore: 4,
    scoresBefore: [3, 0, 3],
    positiveWinsBefore: [1, 0, 1],
  });

  assert.equal(result.kind, 'TWO_TIE_CANCEL_POSITIVE');
  assert.deepEqual(result.canceledPlayers, [0, 2]);
  assert.deepEqual(result.affectedPlayers, [1]);
  assert.deepEqual(result.scoreDeltas, [0, 6, 0]);
  assert.deepEqual(result.scoresAfter, [3, 6, 3]);
  assert.equal(result.jackpotAfter, 0);
});

test('2-tie-cancel on Zonk penalizes BOTH tied players by -1 and keeps 3rd player safe', () => {
  const result = resolveTawarRound({
    bids: [4, 4, 1],
    currentPrize: -2,
    jackpotBefore: 2,
    scoresBefore: [5, 0, 2],
    positiveWinsBefore: [1, 0, 0],
  });

  assert.equal(result.kind, 'TWO_TIE_CANCEL_ZONK');
  assert.deepEqual(result.canceledPlayers, [0, 1]);
  assert.deepEqual(result.affectedPlayers, [0, 1]);
  assert.deepEqual(result.scoreDeltas, [-1, -1, 0]);
  assert.deepEqual(result.scoresAfter, [4, 0, 2]);
  assert.equal(result.jackpotAfter, 2);
});

test('3-tie-rollover stacks positive jackpot across rounds and neutralizes Zonk safely', () => {
  const first = resolveTawarRound({
    bids: [5, 5, 5],
    currentPrize: 3,
    jackpotBefore: 0,
    scoresBefore: [2, 2, 2],
    positiveWinsBefore: [0, 0, 0],
  });

  assert.equal(first.kind, 'THREE_TIE_ROLLOVER');
  assert.equal(first.jackpotAfter, 3);

  const second = resolveTawarRound({
    bids: [3, 3, 3],
    currentPrize: 2,
    jackpotBefore: first.jackpotAfter,
    scoresBefore: first.scoresAfter,
    positiveWinsBefore: first.positiveWinsAfter,
  });

  assert.equal(second.jackpotAfter, 5);

  const zonkTie = resolveTawarRound({
    bids: [1, 1, 1],
    currentPrize: -2,
    jackpotBefore: second.jackpotAfter,
    scoresBefore: second.scoresAfter,
    positiveWinsBefore: second.positiveWinsAfter,
  });

  assert.equal(zonkTie.jackpotAfter, 5);
  assert.deepEqual(zonkTie.scoreDeltas, [0, 0, 0]);
});

test('applyScoreFloor clamps negative scores at 0 and rankTawarPlayers breaks ties by positive wins', () => {
  assert.equal(applyScoreFloor(1, -2), 0);
  assert.equal(applyScoreFloor(0, -1), 0);
  assert.equal(applyScoreFloor(3, -2), 1);

  const ranking = rankTawarPlayers([6, 6, 4], [1, 2, 1]);
  assert.equal(ranking[0].playerIndex, 1);
  assert.equal(ranking[0].rank, 1);
  assert.equal(ranking[1].playerIndex, 0);
  assert.equal(ranking[1].rank, 2);
  assert.deepEqual(getRemainingCards([1, 4, 7]), [2, 3, 5, 6]);
});
