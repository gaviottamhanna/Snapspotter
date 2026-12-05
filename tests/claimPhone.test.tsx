import { act } from '@testing-library/react-native';
import { DEMO_CODE } from '../src/store/AppStore';
import { renderStore } from './render';

const user = { fullName: 'Rami Haddad', email: 'rami@example.com', countryCode: '+961', phone: '70123456' };

describe('Phone check before claiming a page', () => {
  it('an email sign-up confirms a phone number with a code', async () => {
    const { result } = await renderStore();
    await act(async () => {
      await result.current.signUp(user);
      await result.current.verify(DEMO_CODE);
    });
    expect(await result.current.phoneVerified()).toBe(false);
    expect((await result.current.startPhoneCheck('+961', '12')).ok).toBe(false);
    expect((await result.current.startPhoneCheck('+961', '070 123 456')).ok).toBe(true);
    let ok = true;
    await act(async () => {
      ok = await result.current.confirmPhoneCheck('000000');
    });
    expect(ok).toBe(false);
    await act(async () => {
      ok = await result.current.confirmPhoneCheck(DEMO_CODE);
    });
    expect(ok).toBe(true);
    expect(await result.current.phoneVerified()).toBe(true);
  });

  it('a phone sign-up is already confirmed', async () => {
    const { result } = await renderStore();
    await act(async () => {
      await result.current.signUp(user, 'whatsapp');
      await result.current.verify(DEMO_CODE);
    });
    expect(await result.current.phoneVerified()).toBe(true);
  });
});
