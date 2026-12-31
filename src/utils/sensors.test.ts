import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COOLDOWN_MS,
  HYSTERESIS_RESET,
  TRIGGER_THRESHOLD,
  computeTiltDelta,
  evaluateTiltStep,
  normalizeTiltRatio,
} from './sensors';

test('computeTiltDelta respects polarity and guards non-finite values', () => {
  assert.equal(computeTiltDelta(8.5, 4.0, 1), 4.5);
  assert.equal(computeTiltDelta(8.5, 4.0, -1), -4.5);
  assert.equal(computeTiltDelta(Number.NaN, 4.0, 1), 0);
  assert.equal(computeTiltDelta(4.0, Number.POSITIVE_INFINITY, 1), 0);
});

test('normalizeTiltRatio clamps cleanly between -1 and 1', () => {
  assert.equal(normalizeTiltRatio(0), 0);
  assert.equal(normalizeTiltRatio(TRIGGER_THRESHOLD), 1);
  assert.equal(normalizeTiltRatio(-TRIGGER_THRESHOLD * 3), -1);
  assert.equal(normalizeTiltRatio(TRIGGER_THRESHOLD / 2), 0.5);
});

test('evaluateTiltStep triggers BENAR/LEWAT then enforces cooldown & hysteresis', () => {
  const initial = { armed: true, lastTriggerAt: 0 };

  // Below threshold does not trigger
  const idle = evaluateTiltStep(initial, TRIGGER_THRESHOLD - 0.5, 1000);
  assert.equal(idle.triggered, null);
  assert.equal(idle.nextState.armed, true);

  // At or above positive threshold triggers BENAR and disarms
  const benar = evaluateTiltStep(idle.nextState, TRIGGER_THRESHOLD + 0.2, 1100);
  assert.equal(benar.triggered, 'BENAR');
  assert.equal(benar.nextState.armed, false);

  // Still holding tilted during/after cooldown must NOT re-trigger
  const stillTilted = evaluateTiltStep(benar.nextState, TRIGGER_THRESHOLD + 1, 1100 + COOLDOWN_MS + 100);
  assert.equal(stillTilted.triggered, null);
  assert.equal(stillTilted.nextState.armed, false);

  // Returning to neutral BEFORE cooldown ends stays disarmed
  const earlyReset = evaluateTiltStep(benar.nextState, 0.2, 1100 + COOLDOWN_MS - 100);
  assert.equal(earlyReset.triggered, null);
  assert.equal(earlyReset.nextState.armed, false);

  // Returning inside hysteresis band AFTER cooldown re-arms
  const rearmed = evaluateTiltStep(benar.nextState, HYSTERESIS_RESET - 0.1, 1100 + COOLDOWN_MS);
  assert.equal(rearmed.triggered, null);
  assert.equal(rearmed.nextState.armed, true);

  // Negative threshold triggers LEWAT
  const lewat = evaluateTiltStep(rearmed.nextState, -TRIGGER_THRESHOLD, 2500);
  assert.equal(lewat.triggered, 'LEWAT');
  assert.equal(lewat.nextState.armed, false);
});
