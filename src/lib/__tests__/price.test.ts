/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { approxLbp } from '../price';

test('LBP amounts are rounded and grouped', () => {
  assert.equal(approxLbp(80, 89_500), '7,160,000');
  assert.equal(approxLbp(15, 89_500), '1,340,000');
  assert.equal(approxLbp(0, 89_500), '0');
});
