/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchFolder, slug, sortFiles } from '../import_my_photos';

test('folder names find the right page or place', () => {
  const pages = [
    { id: 'ph-1', name: 'Gaviotta' },
    { id: 'st-1', name: 'Gaviotta Studios' },
  ];
  assert.equal((matchFolder('gaviotta', pages) as { id: string }).id, 'ph-1');
  assert.equal((matchFolder('gaviotta-studios', pages) as { id: string }).id, 'st-1');
  const places = [
    { id: 'p6', name: 'Rashaya: Citadel of Independence', region: 'Rashaya' },
    { id: 'v-qadisha', name: 'Qadisha Valley', region: 'Qadisha Valley' },
  ];
  assert.equal((matchFolder('rashaya', places) as { id: string }).id, 'p6');
  assert.equal((matchFolder('v-qadisha', places) as { id: string }).id, 'v-qadisha');
  assert.equal(matchFolder('tyre', places), null);
  assert.equal(slug('Deir el Qamar!'), 'deir-el-qamar');
});

test('avatar and cover are picked out, the rest keeps number order', () => {
  const f = sortFiles(['10.jpg', '2.jpg', 'cover.JPG', 'avatar.png', 'notes.txt']);
  assert.deepEqual([f.avatar, f.cover, f.gallery], ['avatar.png', 'cover.JPG', ['2.jpg', '10.jpg']]);
});
