/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseCsv, validate } from '../import_pages';

test('the template CSV is valid', () => {
  const { ok, errors } = validate(parseCsv(readFileSync(join(__dirname, '../../data/pages_template.csv'), 'utf8')));
  assert.deepEqual(errors, []);
  assert.equal(ok.length, 3);
  assert.equal(ok[0].whatsapp, '96170123456');
  assert.equal(ok[0].instagram, 'example.photo');
});

test('CSV quotes and bad rows', () => {
  const rows = parseCsv('kind,name,region,type\r\nplace,"Beach, north",batroun,beach\r\nshop,X,Mars,\r\n');
  assert.equal(rows[0].name, 'Beach, north');
  const { ok, errors } = validate(rows);
  assert.equal(ok[0].region, 'Batroun');
  assert.equal(ok[0].type, 'Beach');
  assert.equal(errors.length, 1);
  assert.match(errors[0], /line 3.*kind.*region/);
});
