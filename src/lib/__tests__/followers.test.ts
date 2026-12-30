import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCount, shortCount } from '../followers';

test('short follower counts', () => {
  assert.equal(shortCount(950), '950');
  assert.equal(shortCount(12500), '12.5K');
  assert.equal(shortCount(12599), '12.5K');
  assert.equal(shortCount(250000), '250K');
  assert.equal(shortCount(1234567), '1.2M');
});

test('typed follower counts', () => {
  assert.equal(parseCount('12,500'), 12500);
  assert.equal(parseCount('12.500'), 12500);
  assert.equal(parseCount('12.5k'), 12500);
  assert.equal(parseCount('12,5K'), 12500);
  assert.equal(parseCount('1.2M'), 1200000);
  assert.equal(parseCount(' 800 '), 800);
  assert.equal(parseCount(''), null);
  assert.equal(parseCount('abc'), null);
});
