/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ar from '../ar.json';
import en from '../en.json';

type Dict = Record<string, Record<string, string>>;
const vars = (s: string) => (s.match(/\{\{\s*\w+\s*\}\}/g) ?? []).filter((v) => !v.includes('count')).sort().join(',');
// Plural forms differ by language (Arabic has six), so compare keys without the plural suffix.
const PLURAL = /_(zero|one|two|few|many|other)$/;
const flat = (d: Dict) =>
  new Map(Object.entries(d).flatMap(([ns, keys]) => Object.entries(keys).map(([k, v]) => [`${ns}.${k.replace(PLURAL, '')}`, v] as const)));

test('every English key has an Arabic translation with the same placeholders', () => {
  const a = flat(ar as Dict);
  const missing: string[] = [];
  for (const [key, v] of flat(en as Dict)) {
    const tr = a.get(key);
    if (!tr) missing.push(key);
    else assert.equal(vars(tr), vars(v), `placeholders differ in ${key}`);
  }
  assert.deepEqual(missing, []);
});

test('no Arabic key without an English one', () => {
  const e = flat(en as Dict);
  assert.deepEqual([...flat(ar as Dict).keys()].filter((k) => !e.has(k)), []);
});
