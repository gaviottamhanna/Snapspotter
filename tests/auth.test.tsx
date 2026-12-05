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
});
