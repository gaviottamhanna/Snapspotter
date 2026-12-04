/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatWhatsApp, normalizeInstagram, normalizeWhatsApp } from '../contactFormat';

test('normalizes Lebanese mobile numbers', () => {
  assert.equal(normalizeWhatsApp('03 123 456'), '9613123456');
  assert.equal(normalizeWhatsApp('+961 70 123 456'), '96170123456');
  assert.equal(normalizeWhatsApp('0096181123456'), '96181123456');
  assert.equal(normalizeWhatsApp('71-123-456'), '96171123456');
  assert.equal(normalizeWhatsApp('01 123 456'), null); // Beirut landline
  assert.equal(normalizeWhatsApp('70 123 45'), null);
  assert.equal(normalizeWhatsApp('+33 6 12 34 56 78'), null);
});

test('formats numbers for display', () => {
  assert.equal(formatWhatsApp('96170123456'), '+961 70 123 456');
  assert.equal(formatWhatsApp('9613123456'), '+961 3 123 456');
});

test('cleans Instagram usernames', () => {
  assert.equal(normalizeInstagram('@Gaviotta.Studios'), 'gaviotta.studios');
  assert.equal(normalizeInstagram('https://www.instagram.com/lea_h/?igsh=abc'), 'lea_h');
  assert.equal(normalizeInstagram('instagram.com/nour'), 'nour');
  assert.equal(normalizeInstagram('bad name'), null);
  assert.equal(normalizeInstagram('a..b'), null);
  assert.equal(normalizeInstagram(''), null);
});
