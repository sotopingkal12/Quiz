import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTebakAnswer,
  createInitialTebakTurnState,
  undoLastTebakAnswer,
} from './tebakLogic';

test('applyTebakAnswer and undoLastTebakAnswer revert BENAR and LEWAT cleanly', () => {
  const initial = createInitialTebakTurnState(false);

  assert.deepEqual(undoLastTebakAnswer(initial), initial);
  assert.equal(initial.graceSkipsLeft, 1);

  const afterBenar = applyTebakAnswer(initial, 'BENAR', 1, 'Pemain 2: Kucing');
  assert.equal(afterBenar.cardIndex, 1);
  assert.equal(afterBenar.turnCorrect, 1);
  assert.equal(afterBenar.streak, 1);
  assert.equal(afterBenar.bestStreak, 1);
  assert.deepEqual(afterBenar.rawScores, [0, 1, 0]);
  assert.deepEqual(afterBenar.validActions, [0, 1, 0]);

  const undone = undoLastTebakAnswer(afterBenar);
  assert.equal(undone.cardIndex, 0);
  assert.equal(undone.turnCorrect, 0);
  assert.equal(undone.streak, 0);
  assert.deepEqual(undone.rawScores, [0, 0, 0]);
  assert.equal(undone.lastEntry, null);

  const afterSkip = applyTebakAnswer(undone, 'LEWAT', 1, 'Pemain 2: Gajah (Lewat Gratis)');
  assert.equal(afterSkip.turnSkip, 1);
  assert.equal(afterSkip.graceSkipsLeft, 0);
  assert.deepEqual(afterSkip.rawScores, [0, 0, 0]);

  const undoneSkip = undoLastTebakAnswer(afterSkip);
  assert.equal(undoneSkip.turnSkip, 0);
  assert.equal(undoneSkip.graceSkipsLeft, 1);
  assert.equal(undoneSkip.cardIndex, 0);
});

test('free skips match SD vs non-SD budget and penalize -1 floored at 0 afterwards', () => {
  const nonSd = createInitialTebakTurnState(false);
  assert.equal(nonSd.graceSkipsLeft, 1);

  const s1 = applyTebakAnswer(nonSd, 'LEWAT', 0, 'Skip 1');
  assert.equal(s1.graceSkipsLeft, 0);
  assert.deepEqual(s1.rawScores, [0, 0, 0]);

  // Floor at 0
  const s2 = applyTebakAnswer(s1, 'LEWAT', 0, 'Skip 2');
  assert.deepEqual(s2.rawScores, [0, 0, 0]);
  assert.equal(s2.lastEntry?.penaltyApplied, true);

  // SD gets 2 free skips
  let sd = createInitialTebakTurnState(true);
  assert.equal(sd.graceSkipsLeft, 2);
  sd = applyTebakAnswer(sd, 'BENAR', 2, 'Benar 1');
  sd = applyTebakAnswer(sd, 'BENAR', 2, 'Benar 2');
  assert.deepEqual(sd.rawScores, [0, 0, 2]);
  sd = applyTebakAnswer(sd, 'LEWAT', 2, 'Free 1');
  assert.equal(sd.graceSkipsLeft, 1);
  assert.deepEqual(sd.rawScores, [0, 0, 2]);
  sd = applyTebakAnswer(sd, 'LEWAT', 2, 'Free 2');
  assert.equal(sd.graceSkipsLeft, 0);
  assert.deepEqual(sd.rawScores, [0, 0, 2]);
  // 3rd skip applies -1 penalty
  sd = applyTebakAnswer(sd, 'LEWAT', 2, 'Penalty');
  assert.deepEqual(sd.rawScores, [0, 0, 1]);
  // Undo restores score to 2 and graceSkipsLeft stays 0
  const undonePenalty = undoLastTebakAnswer(sd);
  assert.deepEqual(undonePenalty.rawScores, [0, 0, 2]);
  assert.equal(undonePenalty.graceSkipsLeft, 0);
});

test('3 consecutive BENAR awards +1 streak bonus and resets streak, reversible via undo', () => {
  let st = createInitialTebakTurnState(false);
  st = applyTebakAnswer(st, 'BENAR', 0, 'A');
  st = applyTebakAnswer(st, 'BENAR', 0, 'B');
  assert.equal(st.streak, 2);
  assert.deepEqual(st.rawScores, [2, 0, 0]);

  st = applyTebakAnswer(st, 'BENAR', 0, 'C');
  assert.equal(st.streak, 0);
  assert.equal(st.bestStreak, 3);
  assert.equal(st.streakBonusCount, 1);
  assert.deepEqual(st.rawScores, [4, 0, 0]); // 1 + 1 + (1 + 1 bonus) = 4
  assert.equal(st.lastEntry?.bonusAwarded, true);

  const undoneBonus = undoLastTebakAnswer(st);
  assert.equal(undoneBonus.streak, 2);
  assert.equal(undoneBonus.streakBonusCount, 0);
  assert.deepEqual(undoneBonus.rawScores, [2, 0, 0]);
});
