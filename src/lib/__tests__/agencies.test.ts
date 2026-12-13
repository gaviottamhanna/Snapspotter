import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startingPrice, toPackages } from '../agencyFormat';

test('packages are read defensively from JSON', () => {
  assert.deepEqual(toPackages(null), []);
  assert.deepEqual(
    toPackages([{ name: 'Starter', price_usd: 300, period: 'month', includes: '12 posts' }, { name: '' }, 'x', { name: 'Ads', period: 'weird' }]),
    [
      { name: 'Starter', priceUsd: 300, period: 'month', includes: '12 posts' },
      { name: 'Ads', priceUsd: null, period: 'once', includes: '' },
    ],
  );
});

test('starting price is the lowest priced package', () => {
  const p = (priceUsd: number | null) => ({ name: 'x', priceUsd, period: 'once' as const, includes: '' });
  assert.equal(startingPrice({ packages: [] }), null);
  assert.equal(startingPrice({ packages: [p(null)] }), null);
  assert.equal(startingPrice({ packages: [p(500), p(null), p(200)] }), 200);
});
