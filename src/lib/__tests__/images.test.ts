/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { thumbOf } from '../images';

test('storage photos use their thumbnail', () => {
  const base = 'https://x.supabase.co/storage/v1/object/public/places';
  assert.equal(thumbOf(`${base}/u1/p1.jpg`), `${base}/u1/p1_thumb.jpg`);
  assert.equal(thumbOf(`${base}/u1/p1.jpg?v=2`), `${base}/u1/p1_thumb.jpg?v=2`);
  assert.equal(thumbOf(`${base}/u1/p1_thumb.jpg`), `${base}/u1/p1_thumb.jpg`);
});

test('other addresses are left alone', () => {
  assert.equal(thumbOf('https://picsum.photos/seed/a/800/600'), 'https://picsum.photos/seed/a/800/600');
  assert.equal(thumbOf('file:///var/mobile/photo.jpg'), 'file:///var/mobile/photo.jpg');
  assert.equal(thumbOf(undefined), undefined);
});
