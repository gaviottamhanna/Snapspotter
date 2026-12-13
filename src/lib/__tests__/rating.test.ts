import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyPick, photosLast, proFirst, rankScore, sortByRating, tickFirst } from '../rating';

test('pages without reviews go last, original order kept otherwise', () => {
  const xs = [{ id: 'none' }, { id: 'good', rating: { average: 4.5, count: 10 } }, { id: 'ok', rating: { average: 4, count: 10 } }];
  assert.deepEqual(sortByRating(true, xs).map((x) => x.id), ['good', 'ok', 'none']);
  assert.deepEqual(sortByRating(false, xs).map((x) => x.id), ['none', 'good', 'ok']);
});

test('one 5-star review does not beat many 4.8 reviews', () => {
  assert.ok(rankScore({ average: 4.8, count: 50 }) > rankScore({ average: 5, count: 1 }));
  assert.equal(rankScore(undefined), -1);
});

test('Pro pages first, order kept inside each group', () => {
  const xs = [{ id: 'a' }, { id: 'b', pro: true }, { id: 'c' }, { id: 'd', pro: true }];
  assert.deepEqual(proFirst(xs).map((x) => x.id), ['b', 'd', 'a', 'c']);
  const places = [{ id: 'old', featuredUntil: 1000 }, { id: 'plain' }, { id: 'now', featuredUntil: 5000 }];
  assert.deepEqual(proFirst(places, 2000).map((x) => x.id), ['now', 'old', 'plain']);
});

test('the daily Featured pick rotates by day and is the same all day', () => {
  const xs = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}` }));
  assert.deepEqual(dailyPick(xs, '2026-12-05', 4), dailyPick([...xs].reverse(), '2026-12-05', 4));
  assert.equal(dailyPick(xs, '2026-12-05', 4).length, 4);
  const fronts = new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map((d) => dailyPick(xs, d, 1)[0].id));
  assert.ok(fronts.size > 1, 'the first spot changes over the week');
});

test('photosLast keeps order and moves photo-less pages to the end', () => {
  const xs = [{ id: 'a', n: 0 }, { id: 'b', n: 2 }, { id: 'c', n: 0 }, { id: 'd', n: 1 }];
  assert.deepEqual(photosLast(xs, (x) => x.n > 0).map((x) => x.id), ['b', 'd', 'a', 'c']);
});

test('tickFirst puts blue-tick influencers first, keeping order', () => {
  const xs = [{ id: 'a' }, { id: 'b', tick: true }, { id: 'c' }, { id: 'd', tick: true }];
  assert.deepEqual(tickFirst(xs).map((x) => x.id), ['b', 'd', 'a', 'c']);
});
