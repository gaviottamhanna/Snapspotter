import { act } from '@testing-library/react-native';
import { DEMO_CODE } from '../src/store/AppStore';
import { renderStore } from './render';

describe('sign up and log in', () => {
  it('signs up, rejects a wrong code, accepts the right one and picks roles', async () => {
    const { result } = await renderStore();
    await act(async () => {
      const res = await result.current.signUp({ fullName: 'Lea Haddad', email: 'lea@example.com', countryCode: '+961', phone: '70123456' });
      expect(res.ok).toBe(true);
    });
    expect(result.current.user?.verified).toBe(false);
    await act(async () => expect(await result.current.verify('000000')).toBe(false));
    await act(async () => expect(await result.current.verify(DEMO_CODE)).toBe(true));
    expect(result.current.user?.verified).toBe(true);
    await act(async () => result.current.setRoles(['explorer', 'photographer']));
    expect(result.current.user?.roles).toEqual(['explorer', 'photographer']);
  });

  it('logs out and logs back in', async () => {
    const { result } = await renderStore();
    await act(async () => {
      await result.current.signUp({ fullName: 'Lea Haddad', email: 'lea@example.com', countryCode: '+961', phone: '70123456' });
      await result.current.verify(DEMO_CODE);
    });
    await act(async () => result.current.logOut());
    // Without a server the demo keeps the account on the phone but signed out.
    expect(result.current.user?.verified).toBeFalsy();
    await act(async () => expect((await result.current.logIn('lea@example.com')).ok).toBe(true));
    await act(async () => expect(await result.current.verify(DEMO_CODE)).toBe(true));
    expect(result.current.user?.email).toBe('lea@example.com');
  });

  it('the person chooses SMS or WhatsApp for the code, and can log back in with the phone', async () => {
    const { result } = await renderStore();
    await act(async () => {
      const res = await result.current.signUp({ fullName: 'Lea Haddad', email: 'lea@example.com', countryCode: '+961', phone: '03 123 456' }, 'whatsapp');
      expect(res.ok).toBe(true);
    });
    expect(result.current.codeSentTo()).toEqual({ channel: 'whatsapp', to: '+9613123456' });
    await act(async () => expect(await result.current.verify(DEMO_CODE)).toBe(true));
    await act(async () => result.current.logOut());
    await act(async () => expect((await result.current.logIn({ channel: 'sms', countryCode: '+961', phone: '3123456' })).ok).toBe(true));
    expect(result.current.codeSentTo()).toEqual({ channel: 'sms', to: '+9613123456' });
    // Same phone, same account on this phone.
    expect(result.current.user?.email).toBe('lea@example.com');
    expect(result.current.user?.verified).toBe(true);
  });

  it('refuses a phone number that cannot get a code', async () => {
    const { result } = await renderStore();
    await act(async () => {
      expect((await result.current.signUp({ fullName: 'Lea', email: 'lea@example.com', countryCode: '+961', phone: '12' }, 'sms')).ok).toBe(false);
      expect((await result.current.logIn({ channel: 'whatsapp', countryCode: '+961', phone: '1' })).ok).toBe(false);
    });
  });
});
