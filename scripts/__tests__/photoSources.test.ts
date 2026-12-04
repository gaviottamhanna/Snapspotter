/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commonsCandidates, dedupe, normalizeLicense, stripHtml } from '../lib/photoSources';
import { PLACE_PHOTO_TERMS } from '../place_photo_terms';
import { PLACES } from '../../src/data/mock';

test('only reusable licences are accepted', () => {
  assert.equal(normalizeLicense('CC BY-SA 4.0'), 'CC BY-SA 4.0');
  assert.equal(normalizeLicense('CC BY 2.0'), 'CC BY 2.0');
  assert.equal(normalizeLicense('CC0'), 'CC0');
  assert.equal(normalizeLicense('Public domain'), 'Public domain');
  assert.equal(normalizeLicense('CC BY-NC-SA 2.0'), null);
  assert.equal(normalizeLicense('CC BY-ND 4.0'), null);
  assert.equal(normalizeLicense('Copyrighted free use'), null);
  assert.equal(normalizeLicense(undefined), null);
});

test('author HTML is reduced to text', () => {
  assert.equal(stripHtml('<a href="//commons.wikimedia.org/wiki/User:X">Jane &amp; Co</a>'), 'Jane & Co');
});

test('Commons results keep credits and drop small or non-free files', () => {
  const page = (license: string, width: number, mime = 'image/jpeg') => ({
    title: 'File:x.jpg',
    imageinfo: [{ url: 'https://u/x.jpg', thumburl: 'https://u/1600px-x.jpg', descriptionurl: `https://commons.wikimedia.org/wiki/File:${license}${width}`, width, height: 1000, mime, extmetadata: { LicenseShortName: { value: license }, Artist: { value: '<b>Jane</b>' } } }],
  });
  const out = commonsCandidates([page('CC BY-SA 3.0', 3000), page('CC BY-NC 2.0', 3000), page('CC0', 800), page('CC0', 2000, 'image/svg+xml')]);
  assert.equal(out.length, 1);
  assert.deepEqual([out[0].author, out[0].license, out[0].downloadUrl], ['Jane', 'CC BY-SA 3.0', 'https://u/1600px-x.jpg']);
});

test('photos already imported are skipped', () => {
  const c = (u: string) => ({ source: 'Pexels' as const, downloadUrl: u, sourceUrl: u, author: 'a', license: 'Pexels License', width: 2000, height: 1000 });
  assert.deepEqual(dedupe([c('a'), c('b'), c('a'), c('c')], new Set(['c'])).map((x) => x.sourceUrl), ['a', 'b']);
});

test('every public sample place has English and Arabic search terms', () => {
  const missing = PLACES.filter((p) => p.access !== 'private' && !p.ownerId)
    .filter((p) => !PLACE_PHOTO_TERMS[p.id]?.en.length || !PLACE_PHOTO_TERMS[p.id]?.ar.length)
    .map((p) => p.id);
  assert.deepEqual(missing, []);
});
