import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankScore, sortByRating } from '../rating';

test('pages without reviews go last, original order kept otherwise', () => {
  const xs = [{ id: 'none' }, { id: 'good', rating: { average: 4.5, count: 10 } }, { id: 'ok', rating: { average: 4, count: 10 } }];
  assert.deepEqual(sortByRating(true, xs).map((x) => x.id), ['good', 'ok', 'none']);
  assert.deepEqual(sortByRating(false, xs).map((x) => x.id), ['none', 'good', 'ok']);
});

test('one 5-star review does not beat many 4.8 reviews', () => {
  assert.ok(rankScore({ average: 4.8, count: 50 }) > rankScore({ average: 5, count: 1 }));
  assert.equal(rankScore(undefined), -1);
});
