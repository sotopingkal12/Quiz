import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCompetitiveMedleyPoints,
  computeRoundMedleyDelta,
} from './medleyScoring';
import { drawTakdirChoices, resolveTakdirPicker } from './kartuTakdir';

test('Babak Penentuan (Round 3) scales competitive points to 4 / 2 / 1', () => {
  assert.deepEqual(computeCompetitiveMedleyPoints([10, 6, 3], [1, 1, 1], false), [3, 2, 1]);
  assert.deepEqual(computeCompetitiveMedleyPoints([10, 6, 3], [1, 1, 1], true), [4, 2, 1]);
  // Tie at 1st place in final round
  assert.deepEqual(computeCompetitiveMedleyPoints([8, 8, 2], [1, 1, 1], true), [4, 4, 1]);
  // AFK player stays 0
  assert.deepEqual(computeCompetitiveMedleyPoints([5, 0, 2], [1, 0, 1], true), [4, 0, 2]);
});

test('Co-op Gold grants +1 catch-up bonus to trailing player when gap >= 2', () => {
  const res = computeRoundMedleyDelta(
    {
      gameId: 'just_one_coop',
      mode: 'COOP',
      rawScores: [5, 5, 5],
      validActions: [1, 1, 1],
      coopScore: 5,
      coopMaxScore: 6,
      summary: 'Gold',
    },
    {
      roundIndex: 1,
      medleyPointsBefore: [3, 2, 1],
      activeTakdirCard: null,
    }
  );
  assert.equal(res.coopTier, 'GOLD');
  assert.equal(res.catchUpApplied, true);
  assert.deepEqual(res.points, [3, 3, 4]);
});

test('Kartu Takdir POIN_GANDA doubles final round points cleanly', () => {
  const res = computeRoundMedleyDelta(
    {
      gameId: 'tawar_rahasia',
      mode: 'COMPETITIVE',
      rawScores: [9, 5, 2],
      validActions: [7, 7, 7],
      summary: 'Round 3',
    },
    {
      roundIndex: 2,
      medleyPointsBefore: [4, 5, 3],
      activeTakdirCard: 'POIN_GANDA',
    }
  );
  assert.deepEqual(res.points, [8, 4, 2]);
});

test('Kartu Takdir TAHTA_TERBALIK reverses active ranks while keeping AFK at 0', () => {
  const res = computeRoundMedleyDelta(
    {
      gameId: 'sambung_kata',
      mode: 'COMPETITIVE',
      rawScores: [10, 4, 0],
      validActions: [5, 3, 0],
      summary: 'Reversed',
    },
    {
      roundIndex: 1,
      medleyPointsBefore: [3, 2, 1],
      activeTakdirCard: 'TAHTA_TERBALIK',
    }
  );
  // Active: P0 (10) -> reversed rank 2 -> 2 pts; P1 (4) -> reversed rank 1 -> 3 pts; P2 AFK -> 0 pts
  assert.deepEqual(res.points, [2, 3, 0]);
});

test('Kartu Takdir RAMPAS_MAHKOTA transfers 1 pt from leader to round winner', () => {
  const res = computeRoundMedleyDelta(
    {
      gameId: 'bunglon',
      mode: 'COMPETITIVE',
      rawScores: [0, 3, 2],
      validActions: [1, 1, 1],
      summary: 'Steal',
    },
    {
      roundIndex: 2,
      medleyPointsBefore: [6, 3, 4],
      activeTakdirCard: 'RAMPAS_MAHKOTA',
    }
  );
  // Base final round: P1=4, P2=2, P0=1. Leader before is P0 (6). Winner is P1 -> P1 +1 (5), P0 -1 (0)
  assert.deepEqual(res.points, [0, 5, 2]);
});

test('Kartu Takdir AMAN_BERSAMA floors active players to +2 while keeping AFK at 0', () => {
  const res = computeRoundMedleyDelta(
    {
      gameId: 'abc_lima_dasar',
      mode: 'COMPETITIVE',
      rawScores: [8, 2, 0],
      validActions: [4, 2, 0],
      summary: 'Safe',
    },
    {
      roundIndex: 1,
      medleyPointsBefore: [3, 2, 1],
      activeTakdirCard: 'AMAN_BERSAMA',
    }
  );
  assert.deepEqual(res.points, [3, 2, 0]);

  const resAllActive = computeRoundMedleyDelta(
    {
      gameId: 'abc_lima_dasar',
      mode: 'COMPETITIVE',
      rawScores: [8, 4, 1],
      validActions: [4, 2, 1],
      summary: 'Safe all',
    },
    {
      roundIndex: 1,
      medleyPointsBefore: [3, 2, 1],
      activeTakdirCard: 'AMAN_BERSAMA',
    }
  );
  assert.deepEqual(resAllActive.points, [3, 2, 2]);
});

test('resolveTakdirPicker picks lowest player or TIE_AUTO and drawTakdirChoices guarantees catch-up on >=3 gap', () => {
  assert.equal(resolveTakdirPicker([5, 2, 4]), 1);
  assert.equal(resolveTakdirPicker([3, 3, 3]), 'TIE_AUTO');

  const choices = drawTakdirChoices(2, 'COMPETITIVE', [7, 3, 2]);
  assert.equal(choices.length, 2);
  assert.notEqual(choices[0], choices[1]);
  const hasCatchUp = choices.some((c) =>
    ['RAMPAS_MAHKOTA', 'TAHTA_TERBALIK', 'POIN_GANDA'].includes(c)
  );
  assert.equal(hasCatchUp, true);
});
