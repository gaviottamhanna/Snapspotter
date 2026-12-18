import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOWNS } from '../../data/towns';
import { REGIONS } from '../../types';
import { distanceKm, isNearTown, searchTowns, townsOf } from '../towns';

test('every district in the data is a region of the app', () => {
  for (const d of Object.keys(TOWNS)) assert.ok((REGIONS as readonly string[]).includes(d), d);
});

test('Rashaya has its villages', () => {
  const names = townsOf('Rashaya').map((t) => t.en);
  for (const n of ['Rashaya', 'Kfar Mishki', 'Ain Aata', 'Bakka']) assert.ok(names.includes(n), n);
});

test('search finds a village in English or Arabic, with or without hamza', () => {
  assert.equal(searchTowns('kfar mishki')[0]?.en, 'Kfar Mishki');
  assert.equal(searchTowns('كفر مشكي')[0]?.district, 'Rashaya');
  assert.ok(searchTowns('اهدن').some((t) => t.en === 'Ehden'));
  assert.deepEqual(searchTowns('   '), []);
});

test('only places inside Lebanon (owner: no Syria, no Palestine)', () => {
  for (const d of Object.keys(TOWNS) as (keyof typeof TOWNS)[]) {
    for (const [en, , lat, lng] of TOWNS[d] ?? []) {
      assert.ok(lat > 33.04 && lat < 34.7 && lng > 35.09 && lng < 36.63, `${en} ${lat},${lng}`);
    }
  }
  for (const n of ['Zabadani', 'Metula', 'Kiryat Shmona', 'Tartus', 'Majdal Shams']) assert.equal(searchTowns(n).length, 0, n);
});

test('a place is near a village within 6 km', () => {
  const rashaya = townsOf('Rashaya').find((t) => t.en === 'Rashaya')!;
  assert.ok(isNearTown({ latitude: 33.52, longitude: 35.85 }, rashaya));
  assert.ok(!isNearTown({ latitude: 33.8938, longitude: 35.5018 }, rashaya));
  assert.ok(Math.abs(distanceKm({ latitude: 33.8938, longitude: 35.5018 }, 34.4367, 35.8497) - 69) < 3);
});
