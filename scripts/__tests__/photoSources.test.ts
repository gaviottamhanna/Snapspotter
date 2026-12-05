/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { commonsCandidates, dedupe, defaultLicenseUrl, normalizeLicense, pexelsCandidates, skipReason, stripHtml, unsplashCandidates } from '../lib/photoSources';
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
  assert.equal(defaultLicenseUrl('CC BY-SA 3.0'), 'https://creativecommons.org/licenses/by-sa/3.0/');
});

test('author HTML is reduced to text', () => {
  assert.equal(stripHtml('<a href="//commons.wikimedia.org/wiki/User:X">Jane &amp; Co</a>'), 'Jane & Co');
});

test('maps, logos, drawings, old scans and people are skipped', () => {
  assert.equal(skipReason('File:Map of Byblos.png'), 'not a photo');
  assert.equal(skipReason('Byblos logo'), 'not a photo');
  assert.equal(skipReason('Drawing of Baalbek temple'), 'not a photo');
  assert.equal(skipReason('Portrait of a woman in Jbeil'), 'people are the subject');
  assert.equal(skipReason('Baalbek temple of Bacchus', '1895'), 'old photo');
  assert.equal(skipReason('Qadisha valley from Bcharre', '2019-07-12'), null);
});

const page = (license: string, width: number, title = 'File:x.jpg', mime = 'image/jpeg') => ({
  title,
  imageinfo: [{ url: 'https://u/x.jpg', thumburl: 'https://u/1600px-x.jpg', descriptionurl: `https://commons.wikimedia.org/wiki/${title}${license}${width}`, width, height: 1000, mime, extmetadata: { LicenseShortName: { value: license }, Artist: { value: '<b>Jane</b>' } } }],
});

test('Commons results keep credits and drop small, non-free and non-photo files', () => {
  const out = commonsCandidates([page('CC BY-SA 3.0', 3000), page('CC BY-NC 2.0', 3000), page('CC0', 1000), page('CC0', 2000, 'File:x.svg', 'image/svg+xml'), page('CC0', 3000, 'File:Map of Tyre.jpg')]);
  assert.equal(out.length, 1);
  assert.deepEqual(
    [out[0].source, out[0].author, out[0].license, out[0].licenseUrl, out[0].downloadUrl, out[0].width, out[0].height],
    ['wikimedia', 'Jane', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/', 'https://u/1600px-x.jpg', 3000, 1000],
  );
});

test('Unsplash and Pexels results carry their attribution', () => {
  const [u] = unsplashCandidates([{ width: 4000, height: 3000, alt_description: 'cedar forest', urls: { raw: 'https://images.unsplash.com/x?ixid=1' }, links: { html: 'https://unsplash.com/photos/x', download_location: 'https://api.unsplash.com/photos/x/download' }, user: { name: 'Jo', links: { html: 'https://unsplash.com/@jo' } } }]);
  assert.equal(u.source, 'unsplash');
  assert.match(u.sourceUrl, /utm_source=snapspotter/);
  assert.equal(u.trackUrl, 'https://api.unsplash.com/photos/x/download');
  const p = pexelsCandidates([
    { width: 4000, height: 3000, alt: 'Byblos harbour', url: 'https://www.pexels.com/photo/1', photographer: 'Sam', src: { original: 'https://images.pexels.com/1.jpeg' } },
    { width: 4000, height: 3000, alt: 'woman smiling', url: 'https://www.pexels.com/photo/2', photographer: 'Al', src: { original: 'https://images.pexels.com/2.jpeg' } },
  ]);
  assert.deepEqual(p.map((x) => [x.source, x.author, x.licenseUrl]), [['pexels', 'Sam', 'https://www.pexels.com/license/']]);
});

test('photos already imported are skipped', () => {
  const c = (u: string) => ({ source: 'pexels' as const, downloadUrl: u, sourceUrl: u, author: 'a', license: 'Pexels License', licenseUrl: '', width: 2000, height: 1000, title: '' });
  assert.deepEqual(dedupe([c('a'), c('b'), c('a'), c('c')], new Set(['c'])).map((x) => x.sourceUrl), ['a', 'b']);
});

test('every public sample place has search terms', () => {
  const queries: { placeId: string; searchTerms: string[] }[] = JSON.parse(readFileSync(join(__dirname, '../place_photo_queries.json'), 'utf8'));
  const has = new Set(queries.filter((q) => q.searchTerms.length >= 2).map((q) => q.placeId));
  const missing = PLACES.filter((p) => p.access !== 'private' && !p.ownerId && !has.has(p.id)).map((p) => p.id);
  assert.deepEqual(missing, []);
});

test('sample data uses no random stock photos or faces', () => {
  const all = JSON.stringify(PLACES);
  assert.doesNotMatch(all, /picsum|pravatar/);
});
