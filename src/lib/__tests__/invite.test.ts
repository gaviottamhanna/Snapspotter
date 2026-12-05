/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inviteLinks, inviteMessage } from '../invite';

test('invite message has the link in English and Arabic', () => {
  const msg = inviteMessage('abc123', 'photographer');
  assert.equal(inviteLinks('abc123').app, 'snapspotter://claim/abc123');
  assert.equal(msg.split('https://snapspotter.app/claim/abc123').length, 3);
  assert.match(msg, /Claim your free page/);
  assert.match(msg, /[؀-ۿ]/);
});
