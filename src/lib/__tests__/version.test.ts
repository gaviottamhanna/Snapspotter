import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareVersions, mustUpdate, updateRule } from '../version';

test('compareVersions', () => {
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('1.2.10', '1.3'), -1);
  assert.equal(compareVersions('1.10.0', '1.9.9'), 1);
  assert.equal(compareVersions('2', '1.99.99'), 1);
  assert.equal(compareVersions('1.0', '1.0.0'), 0);
});

test('mustUpdate only when older, never when unknown', () => {
  assert.equal(mustUpdate('1.0.0', '1.1.0'), true);
  assert.equal(mustUpdate('1.1.0', '1.1.0'), false);
  assert.equal(mustUpdate('1.2.0', '1.1.0'), false);
  assert.equal(mustUpdate(null, '1.1.0'), false);
  assert.equal(mustUpdate('1.0.0', null), false);
});

test('updateRule reads the platform values', () => {
  const rule = updateRule('android', { ios: '1.0.0', android: '1.2.0' }, { android: 'https://play.google.com/x' });
  assert.deepEqual(rule, { min: '1.2.0', storeUrl: 'https://play.google.com/x' });
  assert.deepEqual(updateRule('ios', null, undefined), { min: null, storeUrl: null });
  assert.deepEqual(updateRule('ios', { ios: ' ' }, { ios: '' }), { min: null, storeUrl: null });
});
