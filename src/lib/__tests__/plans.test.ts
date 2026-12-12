/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canSellNow, planLimits, productId, reelPlatform, REEL_URL, saleLimit, tierSaleLimit } from '../plans';

test('plan limits follow the owner\'s rules (9 Dec 2026)', () => {
  assert.deepEqual(planLimits('photographer', 'paid', 'starter'), { photos: 15, reels: 0, top: false });
  assert.deepEqual(planLimits('photographer', 'paid', 'plus'), { photos: 30, reels: 3, top: false });
  assert.deepEqual(planLimits('photographer', 'paid', 'premium'), { photos: 50, reels: 10, top: true });
  assert.deepEqual(planLimits('studio', 'paid', 'starter'), { photos: 15, reels: 1, top: false });
  assert.deepEqual(planLimits('studio', 'paid', 'plus'), { photos: 25, reels: 5, top: false });
  assert.deepEqual(planLimits('studio', 'paid', 'premium'), { photos: 60, reels: 15, top: false });
  assert.deepEqual(planLimits('photographer', 'trial'), { photos: 5, reels: 1, top: false });
  assert.equal(planLimits('photographer', 'basic').photos, 5);
  assert.equal(planLimits('photographer', 'basic').reels, 0);
});

test('selling: not free in the free months unless the $10 is paid; included in every plan', () => {
  const now = Date.now();
  assert.equal(canSellNow({ plan: 'trial', trialUsed: true }, now), false);
  assert.equal(canSellNow({ plan: 'trial', trialUsed: true, sellingUnlocked: true }, now), true);
  assert.equal(canSellNow({ plan: 'paid', trialUsed: true, tier: 'starter', periodEnd: now + 1000 }, now), true);
  assert.equal(canSellNow({ plan: 'paid', trialUsed: true, tier: 'starter', periodEnd: now - 1000 }, now), false);
  assert.equal(canSellNow({ plan: 'basic', trialUsed: true }, now), false);
});

test('store product ids', () => {
  assert.equal(productId.plan('studio', 'premium'), 'snapspotter_studio_premium');
  assert.equal(productId.listing, 'snapspotter_listing_post_once');
});

test('reels are links to Instagram, TikTok or YouTube only', () => {
  assert.ok(REEL_URL.test('https://www.instagram.com/reel/abc'));
  assert.ok(REEL_URL.test('https://youtu.be/xyz'));
  assert.ok(!REEL_URL.test('http://www.instagram.com/reel/abc'));
  assert.ok(!REEL_URL.test('https://evil.com/instagram.com/reel'));
  assert.equal(reelPlatform('https://vm.tiktok.com/x'), 'tiktok');
});

test('photos for sale follow the owner\'s limits (12 Dec 2026)', () => {
  assert.equal(saleLimit({ plan: 'paid', tier: 'starter' } as any), 3);
  assert.equal(saleLimit({ plan: 'paid', tier: 'plus' } as any), 10);
  assert.equal(saleLimit({ plan: 'paid', tier: 'premium' } as any), null);
  assert.equal(saleLimit({ plan: 'paid', tier: 'house' } as any), null);
  assert.equal(saleLimit({ plan: 'trial', trialUsed: true, sellingUnlocked: true }), 3);
  assert.equal(saleLimit({ plan: 'trial', trialUsed: true }), 0);
  assert.equal(saleLimit({ plan: 'basic', trialUsed: true }), 0);
  assert.deepEqual([tierSaleLimit('starter'), tierSaleLimit('plus'), tierSaleLimit('premium')], [3, 10, null]);
});
