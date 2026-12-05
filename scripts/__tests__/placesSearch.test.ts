import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD_MASK, HERITAGE_SITES, QUERIES, heritagePlaces, isOffTopic, mergePlaces, parseSearch, searchBody, withHeritage, type MapPlace } from '../../supabase/functions/places-search/places';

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

test('drops shops, restaurants and hotels that Google returns for our searches', () => {
  assert.ok(FIELD_MASK.includes('places.types'));
  assert.equal(isOffTopic(['photographer', 'point_of_interest']), false);
  assert.equal(isOffTopic(['historical_landmark', 'tourist_attraction']), false);
  assert.equal(isOffTopic(undefined), false);
  assert.equal(isOffTopic(['electronics_store']), true);
  assert.equal(isOffTopic(['lebanese_restaurant']), true);
  assert.equal(isOffTopic(['lodging', 'tourist_attraction']), true);
  const { places } = parseSearch(
    {
      places: [
        { id: 's', displayName: { text: 'Studio' }, location: { latitude: 33.9, longitude: 35.5 }, types: ['photographer'] },
        { id: 'c', displayName: { text: 'Camera shop' }, location: { latitude: 33.9, longitude: 35.5 }, types: ['camera_store', 'store'] },
        { id: 'r', displayName: { text: 'Heritage Restaurant' }, location: { latitude: 33.9, longitude: 35.5 }, types: ['restaurant'] },
      ],
    },
    'studio',
  );
  assert.deepEqual(places.map((p) => p.id), ['s']);
});

test('the 8 heritage sites always show, without the Google key', () => {
  assert.deepEqual(
    HERITAGE_SITES.map((h) => h.name),
    ['Baalbek', 'Byblos', 'Tyre', 'Anjar', 'Beiteddine', 'Qadisha Valley', 'Saida Sea Castle', 'Jeita Grotto'],
  );
  const box = searchBody('x').locationRestriction.rectangle;
  for (const h of HERITAGE_SITES) {
    assert.ok(h.lat > box.low.latitude && h.lat < box.high.latitude && h.lng > box.low.longitude && h.lng < box.high.longitude, h.name);
  }
  const only = withHeritage([]);
  assert.equal(only.length, 8);
  assert.ok(only.every((p) => p.fixed && p.category === 'heritage' && p.id.startsWith('fixed:')));
  assert.equal(heritagePlaces((k) => `ar-${k}`)[0].name, 'ar-baalbek');
});

test('a Google result for the same heritage site is not pinned twice; studios stay', () => {
  const g = (id: string, category: MapPlace['category'], lat: number, lng: number): MapPlace => ({ id, name: id, address: '', rating: null, ratingCount: 0, lat, lng, category, mapsUrl: null });
  const merged = withHeritage([
    g('baalbek-google', 'heritage', 34.0065, 36.2045), // same temples, a few hundred metres away
    g('studio-baalbek', 'studio', 34.0065, 36.2045), // a studio next to it stays
    g('other-site', 'heritage', 33.55, 35.75), // another heritage site stays
  ]);
  assert.deepEqual(merged.slice(8).map((p) => p.id), ['studio-baalbek', 'other-site']);
});
