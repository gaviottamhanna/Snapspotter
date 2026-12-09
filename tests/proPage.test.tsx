import { act } from '@testing-library/react-native';
import { canSellNow } from '../src/lib/plans';
import { BASIC_PHOTO_LIMIT, DEMO_CODE, enforceBasic, TRIAL_DAYS } from '../src/store/AppStore';
import type { ProPage } from '../src/types';
import { renderStore } from './render';

async function signedInPhotographer() {
  const hook = await renderStore();
  await act(async () => {
    await hook.result.current.signUp({ fullName: 'Rami Haddad', email: 'rami@example.com', countryCode: '+961', phone: '70123456' });
    await hook.result.current.verify(DEMO_CODE);
  });
  await act(async () => hook.result.current.setRoles(['explorer', 'photographer']));
  return hook;
}

describe('creating a pro page', () => {
  it('saves a photographer page, sends it for review and publishes it after approval', async () => {
    const { result } = await signedInPhotographer();
    await act(async () =>
      result.current.savePhotographer({ displayName: 'Rami Haddad', bio: 'Weddings in Beirut', regions: ['Beirut'], specialties: ['Wedding'], startingPrice: '150' }),
    );
    expect(result.current.photographer?.displayName).toBe('Rami Haddad');
    // Every new page starts with the 2 free months.
    expect(result.current.photographer?.subscription.plan).toBe('trial');

    await act(async () => result.current.submitForReview('photographer'));
    expect(result.current.photographer?.status).toBe('under_review');

    await act(async () => result.current.approve('photographer'));
    expect(result.current.photographer?.status).toBe('published');
  });
});

describe('picking several photos at once', () => {
  it('keeps all of them, publishes the first 5 on Basic and makes the first the cover', async () => {
    const { result } = await signedInPhotographer();
    await act(async () => result.current.savePhotographer({ displayName: 'Rami', regions: ['Beirut'], specialties: ['Wedding'] }));
    await act(async () => result.current.expireTrial('photographer'));
    await act(async () => result.current.addPhotos('photographer', [1, 2, 3, 4, 5, 6, 7].map((i) => `file:///pick${i}.jpg`)));

    const page = result.current.photographer!;
    expect(page.photos).toHaveLength(7);
    expect(page.photos.filter((p) => p.published)).toHaveLength(BASIC_PHOTO_LIMIT);
    expect(page.coverId).toBe(page.photos[0].id);
  });
});

describe('the 5-photo limit on Basic', () => {
  it('publishes the first 5 photos and keeps the 6th as a draft', async () => {
    const { result } = await signedInPhotographer();
    await act(async () => result.current.savePhotographer({ displayName: 'Rami', regions: ['Beirut'], specialties: ['Wedding'] }));
    await act(async () => result.current.expireTrial('photographer'));
    for (let i = 0; i < BASIC_PHOTO_LIMIT + 1; i++) await act(async () => result.current.addPhoto('photographer', `file:///photo${i}.jpg`));

    const photos = result.current.photographer!.photos;
    expect(photos).toHaveLength(6);
    expect(photos.filter((p) => p.published)).toHaveLength(BASIC_PHOTO_LIMIT);

    const draft = photos.find((p) => !p.published)!;
    let res: { ok: boolean; limitReached?: boolean } = { ok: true };
    await act(async () => {
      res = result.current.togglePublish('photographer', draft.id);
    });
    expect(res).toEqual({ ok: false, limitReached: true });

    // Unpublishing one frees a place for the draft.
    const published = photos.find((p) => p.published)!;
    await act(async () => void result.current.togglePublish('photographer', published.id));
    await act(async () => void result.current.togglePublish('photographer', draft.id));
    expect(result.current.photographer!.photos.filter((p) => p.published)).toHaveLength(BASIC_PHOTO_LIMIT);
  });
});

describe('free trial and subscription rules', () => {
  it('starts the free months as soon as the page is made, with 5 photos on show', async () => {
    const { result } = await signedInPhotographer();
    await act(async () => result.current.savePhotographer({ displayName: 'Rami' }));
    expect(result.current.photographer!.subscription.plan).toBe('trial');
    await act(async () => result.current.addPhotos('photographer', [1, 2, 3, 4, 5, 6, 7].map((i) => `file:///t${i}.jpg`)));
    expect(result.current.photographer!.photos).toHaveLength(7);
    expect(result.current.photographer!.photos.filter((p) => p.published)).toHaveLength(5);
  });

  it('turns selling on during the free months only after the $10 unlock, and any plan includes it', async () => {
    const { result } = await signedInPhotographer();
    await act(async () => result.current.savePhotographer({ displayName: 'Rami' }));
    expect(canSellNow(result.current.photographer!.subscription)).toBe(false);
    await act(async () => result.current.unlockSellingDemo('photographer'));
    expect(canSellNow(result.current.photographer!.subscription)).toBe(true);
    await act(async () => result.current.expireTrial('photographer'));
    expect(canSellNow(result.current.photographer!.subscription)).toBe(false);
  });

  it('gives one 2-month trial per page (5 photos), and only once', async () => {
    const { result } = await signedInPhotographer();
    await act(async () => result.current.savePhotographer({ displayName: 'Rami' }));
    await act(async () => result.current.submitForReview('photographer'));
    await act(async () => result.current.approve('photographer'));

    await act(async () => expect((await result.current.startTrial('photographer')).ok).toBe(true));
    const sub = result.current.photographer!.subscription;
    expect(sub.plan).toBe('trial');
    expect(Math.round((sub.trialEnd! - sub.trialStart!) / 86400000)).toBe(TRIAL_DAYS);

    for (let i = 0; i < 8; i++) await act(async () => result.current.addPhoto('photographer', `file:///p${i}.jpg`));
    expect(result.current.photographer!.photos.filter((p) => p.published)).toHaveLength(5);

    // Trial ends without subscribing: back to Basic, extra photos become drafts, nothing is deleted.
    await act(async () => result.current.expireTrial('photographer'));
    expect(result.current.photographer!.subscription.plan).toBe('basic');
    expect(result.current.photographer!.photos).toHaveLength(8);
    expect(result.current.photographer!.photos.filter((p) => p.published)).toHaveLength(BASIC_PHOTO_LIMIT);

    await act(async () => expect((await result.current.startTrial('photographer')).ok).toBe(false));
  });

  it('enforceBasic keeps the first 5 published photos', () => {
    const page: ProPage = {
      status: 'published',
      photos: Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, uri: '', published: i !== 1 })),
      subscription: { plan: 'paid', trialUsed: true },
      views: 0,
      inquiriesDuringTrial: 0,
    };
    const after = enforceBasic(page);
    expect(after.subscription.plan).toBe('basic');
    expect(after.photos.filter((p) => p.published).map((p) => p.id)).toEqual(['p0', 'p2', 'p3', 'p4', 'p5']);
  });
});
