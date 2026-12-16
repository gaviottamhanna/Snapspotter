import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageOf, birthYearFor, inAgeRange, validModelAge } from '../modelFormat';

const now = new Date('2026-12-16T12:00:00Z');

test('age and birth year round-trip', () => {
  assert.equal(birthYearFor(24, now), 2002);
  assert.equal(ageOf(2002, now), 24);
});

test('age ranges for the Models filter', () => {
  assert.ok(inAgeRange(18, '18-24'));
  assert.ok(inAgeRange(24, '18-24'));
  assert.ok(!inAgeRange(25, '18-24'));
  assert.ok(inAgeRange(44, '35-44'));
  assert.ok(inAgeRange(60, '45+'));
  assert.ok(!inAgeRange(44, '45+'));
});

test('only adults may make a model page', () => {
  assert.ok(!validModelAge(17));
  assert.ok(validModelAge(18));
  assert.ok(validModelAge(80));
  assert.ok(!validModelAge(81));
  assert.ok(!validModelAge(20.5));
  assert.ok(!validModelAge(NaN));
});
