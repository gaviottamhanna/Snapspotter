import assert from 'node:assert/strict';
import { test } from 'node:test';
import { samePlaces } from '../samePlace';

const places = [
  { id: 'a', name: 'Mar Mikhael Golden Rooftop', coords: { latitude: 33.8955, longitude: 35.5233 } },
  { id: 'b', name: 'Batroun Seaside Villa', coords: { latitude: 34.255, longitude: 35.658 } },
  { id: 'c', name: 'Silk Museum Garden, Bsous', nameAr: 'متحف الحرير، بسوس', coords: { latitude: 33.82, longitude: 35.55 } },
];

test('the same place under a slightly different name is found', () => {
  assert.deepEqual(samePlaces('Golden rooftop mar mkhael', null, places).map((p) => p.id), ['a']);
  assert.deepEqual(samePlaces('Musée de la soie Bsous', null, places).map((p) => p.id), ['c']);
  assert.deepEqual(samePlaces('بسوس', null, places).map((p) => p.id), ['c']);
});

test('a common word alone is not a match', () => {
  assert.deepEqual(samePlaces('My villa', null, places), []);
  assert.deepEqual(samePlaces('Rooftop', null, places), []);
});

test('a pin right next to a listed place is a match, whatever the name', () => {
  assert.deepEqual(samePlaces('Our place', { latitude: 33.8956, longitude: 35.5234 }, places).map((p) => p.id), ['a']);
});
