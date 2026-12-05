import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beirutDay, beirutNoon, beirutOffsetHours, beirutTime, nextDays, sunDay, sunNow } from '../sun';

const BEIRUT = { lat: 33.8938, lng: 35.5018 };

test('Lebanon time: UTC+2 in winter, UTC+3 in summer, switching on the last Sundays of March and October', () => {
  assert.equal(beirutOffsetHours(new Date('2026-01-15T12:00:00Z')), 2);
  assert.equal(beirutOffsetHours(new Date('2026-07-15T12:00:00Z')), 3);
  // 2026: last Sunday of March = 29 March, of October = 25 October (00:00 local).
  assert.equal(beirutOffsetHours(new Date('2026-03-28T21:59:00Z')), 2);
  assert.equal(beirutOffsetHours(new Date('2026-03-28T22:00:00Z')), 3);
  assert.equal(beirutOffsetHours(new Date('2026-10-24T20:59:00Z')), 3);
  assert.equal(beirutOffsetHours(new Date('2026-10-24T21:00:00Z')), 2);
});

test('day and time are shown in Lebanon time', () => {
  assert.equal(beirutTime(new Date('2026-12-05T15:30:00Z')), '17:30');
  assert.equal(beirutDay(new Date('2026-12-05T22:30:00Z')), '2026-12-06'); // already past midnight in Beirut
  assert.equal(beirutNoon('2026-07-01').toISOString(), '2026-07-01T09:00:00.000Z');
  assert.deepEqual(nextDays(3, new Date('2026-12-05T10:00:00Z')), ['2026-12-05', '2026-12-06', '2026-12-07']);
});

test('sunset in Beirut is around 16:30 in December and 19:50 in late June', () => {
  const dec = sunDay('2026-12-05', BEIRUT.lat, BEIRUT.lng);
  const jun = sunDay('2026-06-21', BEIRUT.lat, BEIRUT.lng);
  const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  assert.ok(dec.sunset && jun.sunset);
  assert.ok(Math.abs(minutes(beirutTime(dec.sunset)) - (16 * 60 + 28)) < 10, beirutTime(dec.sunset));
  assert.ok(Math.abs(minutes(beirutTime(jun.sunset)) - (19 * 60 + 52)) < 10, beirutTime(jun.sunset));
  // golden hour ends at sunset, blue hour comes after
  assert.equal(dec.goldenEvening[1]!.getTime(), dec.sunset!.getTime());
  assert.ok(dec.blueEvening[0]! > dec.sunset! && dec.blueEvening[1]! > dec.blueEvening[0]!);
  assert.ok(dec.goldenMorning[0]! < dec.goldenMorning[1]!);
});

test('sun position: low in the west before sunset, high in the south at noon, gone at night', () => {
  const evening = sunNow(new Date('2026-12-05T14:00:00Z'), BEIRUT.lat, BEIRUT.lng); // 16:00 Beirut
  assert.equal(evening.direction, 'sw');
  assert.equal(evening.height, 'low');
  assert.ok(['golden', 'soft'].includes(evening.light));
  const noon = sunNow(new Date('2026-06-21T09:40:00Z'), BEIRUT.lat, BEIRUT.lng);
  assert.equal(noon.height, 'high');
  assert.equal(noon.light, 'harsh');
  assert.equal(sunNow(new Date('2026-12-05T22:00:00Z'), BEIRUT.lat, BEIRUT.lng).light, 'night');
});
