import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annotateBody, isOurStorage, parseAnnotate, verdict } from '../../supabase/functions/moderate-photo/safesearch';

test('nudity and violence are flagged; ordinary shoots pass', () => {
  assert.equal(verdict({ adult: 'LIKELY', violence: 'VERY_UNLIKELY', racy: 'POSSIBLE' }).flagged, true);
  assert.equal(verdict({ adult: 'UNLIKELY', violence: 'VERY_LIKELY', racy: 'UNLIKELY' }).flagged, true);
  assert.equal(verdict({ adult: 'POSSIBLE', violence: 'UNLIKELY', racy: 'LIKELY' }).flagged, false); // beach / wedding
  assert.equal(verdict({ adult: 'UNLIKELY', violence: 'UNLIKELY', racy: 'VERY_LIKELY' }).flagged, true);
  assert.equal(verdict(null).flagged, false);
  assert.deepEqual(verdict({ adult: 'LIKELY' }).labels, { adult: 'LIKELY', violence: 'UNKNOWN', racy: 'UNKNOWN' });
});

test('reads the Vision answer and builds the request', () => {
  assert.deepEqual(parseAnnotate({ responses: [{ safeSearchAnnotation: { adult: 'VERY_UNLIKELY' } }] }), { safe: { adult: 'VERY_UNLIKELY' } });
  assert.deepEqual(parseAnnotate({ responses: [{ error: { message: 'bad image' } }] }), { error: 'bad image' });
  assert.ok('error' in parseAnnotate({}));
  assert.equal(annotateBody('AAA').requests[0].features[0].type, 'SAFE_SEARCH_DETECTION');
});

test('only photos from our own storage are fetched', () => {
  const project = 'https://abc.supabase.co';
  assert.equal(isOurStorage('https://abc.supabase.co/storage/v1/object/public/portfolio/u/1.jpg', project), true);
  assert.equal(isOurStorage('https://evil.example/storage/v1/object/public/x.jpg', project), false);
  assert.equal(isOurStorage('https://abc.supabase.co/storage/v1/object/public/x.jpg', ''), false);
});
