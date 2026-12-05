import { act } from '@testing-library/react-native';
import { DEMO_CODE, MY_PHOTOGRAPHER_ID } from '../src/store/AppStore';
import { renderStore } from './render';

async function signedIn(roles: ('explorer' | 'photographer')[] = ['explorer']) {
  const hook = await renderStore();
  await act(async () => {
    await hook.result.current.signUp({ fullName: 'Maya Saad', email: 'maya@example.com', countryCode: '+961', phone: '70999888' });
    await hook.result.current.verify(DEMO_CODE);
  });
  await act(async () => hook.result.current.setRoles(roles));
  return hook;
}

describe('reviews', () => {
  it('one review per person, editable, shown in the average on the card', async () => {
    const { result } = await signedIn();
    const p = result.current.photographers[0];
    expect(await result.current.canReview('photographer', p.id)).toBe(true);
    expect((await result.current.saveReview('photographer', p.id, 0, 'no stars')).ok).toBe(false);

    await act(async () => {
      await result.current.saveReview('photographer', p.id, 4, 'Nice session');
    });
    let list = await result.current.loadReviews('photographer', p.id);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ rating: 4, text: 'Nice session', mine: true, authorName: 'Maya Saad' });

    // Saving again edits the same review (one per person).
    await act(async () => {
      await result.current.saveReview('photographer', p.id, 5, 'Even better on second look', list[0].id);
    });
    list = await result.current.loadReviews('photographer', p.id);
    expect(list).toHaveLength(1);
    expect(list[0].rating).toBe(5);
    expect(result.current.photographers.find((x) => x.id === p.id)?.rating).toEqual({ average: 5, count: 1 });

    await act(async () => {
      await result.current.deleteReview(list[0].id);
    });
    expect(await result.current.loadReviews('photographer', p.id)).toHaveLength(0);
  });

  it('you cannot review your own page; the owner replies once', async () => {
    const { result } = await signedIn(['explorer', 'photographer']);
    await act(async () => result.current.savePhotographer({ displayName: 'Maya Photo', regions: ['Beirut'], specialties: ['Portrait'] }));
    await act(async () => result.current.submitForReview('photographer'));
    await act(async () => result.current.approve('photographer'));
    expect(await result.current.canReview('photographer', MY_PHOTOGRAPHER_ID)).toBe(false);

    const [sample] = await result.current.loadReviews('photographer', MY_PHOTOGRAPHER_ID);
    expect(sample.mine).toBe(false);
    await act(async () => {
      expect(await result.current.replyToReview(sample.id, 'Thank you Nour!')).toEqual({ ok: true });
    });
    expect((await result.current.loadReviews('photographer', MY_PHOTOGRAPHER_ID))[0].reply).toBe('Thank you Nour!');
    expect((await result.current.replyToReview(sample.id, 'Second reply')).ok).toBe(false);
  });

  it('a review can be reported', async () => {
    const { result } = await signedIn();
    expect(await result.current.report({ kind: 'review', id: 'r1', name: 'Someone' }, 'harassment')).toEqual({ ok: true });
  });
});
