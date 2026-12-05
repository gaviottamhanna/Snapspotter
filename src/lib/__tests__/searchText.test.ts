import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesQuery, normalize, searchTerms } from '../searchText';

test('normalizes Arabic letters, accents, case and marks', () => {
  assert.equal(normalize('زحلة'), normalize('زحله'));
  assert.equal(normalize('إهدن'), 'اهدن');
  assert.equal(normalize('مستشفى'), 'مستشفي');
  assert.equal(normalize('Zahlé'), 'zahle');
  assert.equal(normalize('بَيْرُوت'), 'بيروت');
  assert.equal(normalize('⁨Beirut⁩!'), 'beirut');
});

test('maps other spellings and Arabic names to the data word, keeping what was typed', () => {
  assert.deepEqual(searchTerms('Jbeil'), [['jbeil', 'byblos']]);
  assert.deepEqual(searchTerms('rachaya sunset'), [['rachaya', 'rashaya'], ['sunset']]);
  assert.deepEqual(searchTerms('البقاع الغربي'), [['البقاع الغربي', 'west bekaa']]);
  assert.deepEqual(searchTerms('Sidon'), [['sidon', 'saida']]);
  assert.deepEqual(searchTerms('صور'), [['صور', 'tyre']]);
});

test('finds places by any of their names', () => {
  const byblosPlace = 'Old Souk Byblos Mount Lebanon جبيل جبل لبنان Heritage';
  for (const q of ['jbeil', 'Byblos', 'جبيل', 'JBAIL souk', 'mount lebanon']) assert.equal(matchesQuery(byblosPlace, q), true);
  assert.equal(matchesQuery(byblosPlace, 'batroun'), false);
  const sea = 'Ramlet al Bayda بحر بيروت Beach Beirut';
  assert.equal(matchesQuery(sea, 'بحر'), true); // matches as typed even though it also means "beach"
  assert.equal(matchesQuery('Kfardebian Keserwan', 'kesrouan'), true);
  assert.equal(matchesQuery('Studio X', 'photographer beirut', (t) => t === 'photographer'), false);
  assert.equal(matchesQuery('Studio X Beirut', 'photographer beirut', (t) => t === 'photographer'), true);
});
