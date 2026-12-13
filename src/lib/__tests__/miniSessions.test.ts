import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beirutToday, checkMiniSession, spotsLeft } from '../miniSessionRules';

const ok = { title: 'Christmas mini', location: 'Zouk Mikael', date: '2026-12-20', durationMin: '15', slots: '12', price: '50' };

test('a complete mini session passes', () => {
  assert.deepEqual(checkMiniSession(ok, '2026-12-13'), []);
});

test('past dates, bad numbers and empty fields are refused', () => {
  const e = checkMiniSession({ title: ' ', location: '', date: '2026-12-01', durationMin: '2', slots: '0', price: 'abc' }, '2026-12-13');
  assert.deepEqual(e, ['mini.need_title', 'mini.need_location', 'mini.need_date', 'mini.need_duration', 'mini.need_slots', 'mini.need_price']);
});

test('price may stay empty (ask on WhatsApp)', () => {
  assert.deepEqual(checkMiniSession({ ...ok, price: '' }, '2026-12-13'), []);
});

test('spots left never goes below zero', () => {
  assert.equal(spotsLeft({ slots: 5, slotsTaken: 2 }), 3);
  assert.equal(spotsLeft({ slots: 5, slotsTaken: 9 }), 0);
});

test('today is computed in Beirut time', () => {
  // 23:30 UTC on 12 Dec is already 13 Dec in Beirut (UTC+2).
  assert.equal(beirutToday(new Date('2026-12-12T23:30:00Z')), '2026-12-13');
});
