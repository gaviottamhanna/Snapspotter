import { act } from '@testing-library/react-native';
import { DEMO_CODE } from '../src/store/AppStore';
import { renderStore } from './render';

const PHOTOS = { front: 'file:///front.jpg', back: 'file:///back.jpg', selfie: 'file:///selfie.jpg' };

async function signedInPro() {
  const hook = await renderStore();
  await act(async () => {
    await hook.result.current.signUp({ fullName: 'Rami Haddad', email: 'rami@example.com', countryCode: '+961', phone: '70123456' });
    await hook.result.current.verify(DEMO_CODE);
  });
  await act(async () => hook.result.current.setRoles(['explorer', 'photographer']));
  return hook;
}

describe('ID verification', () => {
  it('goes not submitted → pending → rejected with a reason → pending again → verified', async () => {
    const { result } = await signedInPro();
    expect(result.current.verification.status).toBe('not_submitted');

    await act(async () => {
      expect(await result.current.submitVerification(PHOTOS)).toEqual({ ok: true });
    });
    expect(result.current.verification.status).toBe('pending');

    const waiting = await result.current.adminVerifications();
    expect(waiting).toHaveLength(1);
    expect(waiting[0].files.selfie).toBe(PHOTOS.selfie);

    // A rejection needs a reason, which the person then sees.
    expect((await result.current.decideVerification(waiting[0].userId, false, ' ')).ok).toBe(false);
    await act(async () => {
      await result.current.decideVerification(waiting[0].userId, false, 'Photos are blurry');
    });
    expect(result.current.verification).toMatchObject({ status: 'rejected', reason: 'Photos are blurry' });
    expect(await result.current.adminVerifications()).toHaveLength(0);

    await act(async () => {
      await result.current.submitVerification(PHOTOS);
    });
    await act(async () => {
      await result.current.decideVerification('me', true);
    });
    expect(result.current.verification.status).toBe('verified');
    expect(result.current.verification.demoFiles).toBeUndefined(); // photos are not kept after the decision
  });
});
