import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, filterCount, filterLocations, placesIn } from '../categories';
import type { Place } from '../../types';

const base = { region: 'Beirut', images: [], description: '', access: 'private', coords: { latitude: 33.9, longitude: 35.5 }, exactLocationVisible: true, status: 'live' } as const;
const villa = { ...base, id: 'v', name: 'V', type: 'Villa', isRental: true, price: { kind: 'hourly', amount: 50 }, priceDay: 300, suitableFor: ['bridal'], styles: ['luxury'], environment: 'both', features: ['pool'] } as unknown as Place;
const spot = { ...base, id: 'n', name: 'N', type: 'Nature', isRental: false, price: { kind: 'free' }, parking: true } as unknown as Place;

test('categories: no cafés or restaurants; studios is not a place type', () => {
  assert.ok(!CATEGORIES.some((c) => (c.key as string) === 'cafes' || c.types?.includes('Café')));
  assert.equal(placesIn('studios', [villa, spot]).length, 0);
  assert.deepEqual(placesIn('villas', [villa, spot]).map((p) => p.id), ['v']);
});

test('filters: bookable vs free, price, use, style, environment, features', () => {
  const all = [villa, spot];
  assert.deepEqual(filterLocations(all, { kind: 'bookable' }).map((p) => p.id), ['v']);
  assert.deepEqual(filterLocations(all, { kind: 'free' }).map((p) => p.id), ['n']);
  assert.deepEqual(filterLocations(all, { price: 'daily' }).map((p) => p.id), ['v']);
  assert.deepEqual(filterLocations(all, { price: 'free' }).map((p) => p.id), ['n']);
  assert.deepEqual(filterLocations(all, { use: 'bridal', style: 'luxury' }).map((p) => p.id), ['v']);
  assert.deepEqual(filterLocations(all, { environment: 'indoor' }).map((p) => p.id), ['v']);
  assert.deepEqual(filterLocations(all, { features: ['parking'] }).map((p) => p.id), ['n']);
  assert.equal(filterLocations(all, {}).length, 2);
  assert.equal(filterCount({ kind: 'free', features: ['pool', 'parking'] }), 3);
});
