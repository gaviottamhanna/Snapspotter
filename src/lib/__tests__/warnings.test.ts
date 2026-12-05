import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WARNING_PRESETS, hasPresetLine, presetText, togglePresetLine } from '../warnings';

test('the four warning presets exist in English and Arabic', () => {
  assert.deepEqual([...WARNING_PRESETS], ['army', 'private', 'permit', 'drone']);
  assert.equal(presetText('army').en, 'No photography near army sites or checkpoints');
  assert.equal(presetText('drone').en, 'Drone requires permission');
  for (const k of WARNING_PRESETS) assert.match(presetText(k).ar, /[؀-ۿ]/);
});

test('a preset is added as its own line once, and tapping again removes it', () => {
  const army = presetText('army').en;
  let w = togglePresetLine('Steep stairs', army);
  assert.equal(w, `Steep stairs\n${army}`);
  assert.equal(hasPresetLine(w, army), true);
  w = togglePresetLine(w, army);
  assert.equal(w, 'Steep stairs');
  assert.equal(togglePresetLine('', army), army);
});

test('public links are made from names like on the server', async () => {
  const { slugify } = await import('../slug');
  assert.equal(slugify('Zahlé Old Souk!'), 'zahle-old-souk');
  assert.equal(slugify('  Rami   Haddad '), 'rami-haddad');
  assert.equal(slugify('مرفأ'), '');
});
