import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUERIES, mergePlaces, parseSearch, searchBody } from '../../supabase/functions/places-search/places';

test('the four searches from the plan, inside Lebanon', () => {
  assert.deepEqual(
    QUERIES.map((q) => q.text),
    ['photography studio in Lebanon', 'photographer in Lebanon', 'heritage site in Lebanon', 'historical landmark in Lebanon'],
  );
  const b = searchBody('x', 'tok');
  assert.equal(b.pageToken, 'tok');
  assert.ok(b.locationRestriction.rectangle.low.latitude < 33.9 && b.locationRestriction.rectangle.high.latitude > 33.8);
});

test('reads a Places answer and skips entries without a position', () => {
  const { places, next } = parseSearch(
    {
      places: [
        { id: 'a', displayName: { text: 'Studio Light' }, formattedAddress: 'Beirut', location: { latitude: 33.89, longitude: 35.5 }, rating: 4.7, userRatingCount: 31, googleMapsUri: 'https://maps.google.com/?cid=1' },
        { id: 'b', displayName: { text: 'No position' } },
      ],
      nextPageToken: 'n1',
    },
    'studio',
  );
  assert.equal(places.length, 1);
  assert.deepEqual(places[0], { id: 'a', name: 'Studio Light', address: 'Beirut', rating: 4.7, ratingCount: 31, lat: 33.89, lng: 35.5, category: 'studio', mapsUrl: 'https://maps.google.com/?cid=1' });
  assert.equal(next, 'n1');
  assert.deepEqual(parseSearch({}, 'heritage'), { places: [], next: undefined });
});

test('a place found twice keeps its first category', () => {
  const p = (id: string, category: 'studio' | 'photographer' | 'heritage') => ({ id, name: id, address: '', rating: null, ratingCount: 0, lat: 33.9, lng: 35.5, category, mapsUrl: null });
  const merged = mergePlaces([[p('x', 'studio')], [p('x', 'photographer'), p('y', 'photographer')], [p('z', 'heritage')], [p('z', 'heritage')]]);
  assert.deepEqual(merged.map((m) => `${m.id}:${m.category}`), ['x:studio', 'y:photographer', 'z:heritage']);
});
