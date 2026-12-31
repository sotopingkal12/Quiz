import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTebakAnswer, undoLastTebakAnswer, type TebakTurnState } from './tebakLogic';

test('applyTebakAnswer and undoLastTebakAnswer revert BENAR and LEWAT cleanly', () => {
  const initial: TebakTurnState = {
    cardIndex: 0,
    turnCorrect: 0,
    turnSkip: 0,
    rawScores: [0, 0, 0],
    validActions: [0, 0, 0],
    highlights: [],
    lastEntry: null,
  };

  // Undo when empty is a safe no-op
  assert.deepEqual(undoLastTebakAnswer(initial), initial);

  // Answer BENAR on card 0
  const afterBenar = applyTebakAnswer(initial, 'BENAR', 1, 'Pemain 2: Kucing');
  assert.equal(afterBenar.cardIndex, 1);
  assert.equal(afterBenar.turnCorrect, 1);
  assert.deepEqual(afterBenar.rawScores, [0, 1, 0]);
  assert.deepEqual(afterBenar.validActions, [0, 1, 0]);
  assert.equal(afterBenar.highlights.length, 1);

  // Undo reverts completely back to card 0
  const undone = undoLastTebakAnswer(afterBenar);
  assert.equal(undone.cardIndex, 0);
  assert.equal(undone.turnCorrect, 0);
  assert.deepEqual(undone.rawScores, [0, 0, 0]);
  assert.deepEqual(undone.validActions, [0, 0, 0]);
  assert.equal(undone.highlights.length, 0);
  assert.equal(undone.lastEntry, null);

  // Answer LEWAT then undo
  const afterSkip = applyTebakAnswer(undone, 'LEWAT', 1, 'Pemain 2: Gajah (Lewat)');
  assert.equal(afterSkip.turnSkip, 1);
  assert.equal(afterSkip.cardIndex, 1);
  const undoneSkip = undoLastTebakAnswer(afterSkip);
  assert.equal(undoneSkip.turnSkip, 0);
  assert.equal(undoneSkip.cardIndex, 0);
  assert.deepEqual(undoneSkip.validActions, [0, 0, 0]);
});
