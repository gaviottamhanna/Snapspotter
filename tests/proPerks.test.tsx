import { act } from '@testing-library/react-native';
import { PLACES } from '../src/data/mock';
import { DEMO_CODE, MY_PHOTOGRAPHER_ID, PAID_PHOTO_LIMIT, photoLimit } from '../src/store/AppStore';
import { renderStore } from './render';

async function publishedPhotographer() {
  const hook = await renderStore();
  const { result } = hook;
  await act(async () => {
    await result.current.signUp({ fullName: 'Rami Haddad', email: 'rami@example.com', countryCode: '+961', phone: '70123456' });
    await result.current.verify(DEMO_CODE);
  });
  await act(async () => result.current.setRoles(['explorer', 'photographer', 'location_owner']));
  await act(async () => result.current.savePhotographer({ displayName: 'Rami Haddad', regions: ['Beirut'], specialties: ['Wedding'] }));
  await act(async () => result.current.submitForReview('photographer'));
  await act(async () => result.current.approve('photographer'));
  return hook;
}

describe('Pro perks', () => {
  it('Basic sees only views; Pro gets the badge, Featured spot, all statistics and no practical photo limit', async () => {
    const { result } = await publishedPhotographer();
    const mine = () => result.current.photographers.find((p) => p.id === MY_PHOTOGRAPHER_ID)!;
    expect(mine().pro).toBe(false);
    let stats = await result.current.pageStats('photographer', MY_PHOTOGRAPHER_ID, 30);
    expect(stats.limited).toBe(true);
    expect(stats.sources).toEqual([]);

    await act(async () => expect((await result.current.startTrial('photographer')).ok).toBe(true));
    expect(mine().pro).toBe(true);
    expect(mine().featured).toBe(true);
    expect(photoLimit(result.current.photographer!)).toBe(PAID_PHOTO_LIMIT);
    stats = await result.current.pageStats('photographer', MY_PHOTOGRAPHER_ID, 30);
    expect(stats.limited).toBe(false);
    expect(stats.sources.length).toBeGreaterThan(0);

    await act(async () => result.current.setFeatured('photographer', false));
    expect(mine().featured).toBe(false);
  });

  it('an owner asks to feature a live place; an admin features it for 30 days and can stop', async () => {
    const { result } = await publishedPhotographer();
    const place = { ...PLACES[0], id: 'my-villa', name: 'My Villa', status: 'live' as const };
    await act(async () => result.current.saveLocation(place));
    await act(async () => expect((await result.current.requestPlaceFeature('my-villa', 'Summer weekends')).ok).toBe(true));
    let status = await result.current.myFeatureStatus();
    expect(status.requests.filter((r) => r.placeId === 'my-villa' && r.status === 'open')).toHaveLength(1);

    const queue = await result.current.adminFeaturedPlaces();
    expect(queue.find((q) => q.placeId === 'my-villa')?.note).toBe('Summer weekends');

    await act(async () => result.current.adminFeaturePlace('my-villa', 30));
    const featured = result.current.places.find((p) => p.id === 'my-villa')!;
    expect(featured.featuredUntil! - Date.now()).toBeGreaterThan(29 * 86_400_000);
    status = await result.current.myFeatureStatus();
    expect(status.featured['my-villa']).toBeGreaterThan(Date.now());
    expect(status.requests.find((r) => r.placeId === 'my-villa')?.status).toBe('done');

    await act(async () => result.current.adminFeaturePlace('my-villa', 0));
    expect(result.current.places.find((p) => p.id === 'my-villa')!.featuredUntil).toBeUndefined();
  });
});
