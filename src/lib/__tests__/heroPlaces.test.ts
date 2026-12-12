import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heroFirst } from '../heroPlaces';

test('hand-picked places come first, in their order; the rest keep theirs', () => {
  const xs = ['a', 'p8', 'b', 'p2', 'c'].map((id) => ({ id }));
  assert.deepEqual(heroFirst(xs).map((x) => x.id), ['p2', 'p8', 'a', 'b', 'c']);
});
