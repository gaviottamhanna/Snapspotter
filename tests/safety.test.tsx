import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';
import { ReportSheet } from '../src/components/Safety';
import { t } from '../src/i18n';
import { DEMO_CODE, MY_PHOTOGRAPHER_ID, useStore } from '../src/store/AppStore';
import { Providers, renderStore } from './render';

async function signedIn() {
  const hook = await renderStore();
  await act(async () => {
    await hook.result.current.signUp({ fullName: 'Lea Khoury', email: 'lea@example.com', countryCode: '+961', phone: '70111222' });
    await hook.result.current.verify(DEMO_CODE);
  });
  return hook;
}

describe('report', () => {
  it('needs a signed-in user, then accepts a report with a reason and note', async () => {
    const hook = await renderStore();
    const target = { kind: 'photographer' as const, id: hook.result.current.photographers[0].id, name: 'X' };
    let res = await hook.result.current.report(target, 'scam', 'asked for a deposit');
    expect(res).toEqual({ ok: false, error: 'SIGN_IN_REQUIRED' });

    const { result } = await signedIn();
    res = await result.current.report(target, 'scam', 'asked for a deposit');
    expect(res).toEqual({ ok: true });
  });

  it('the report sheet sends only after a reason is chosen, and thanks the user', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    let store!: ReturnType<typeof useStore>;
    function Harness() {
      store = useStore();
      const p = store.photographers[0];
      return <ReportSheet target={{ kind: 'photographer', id: p.id, name: p.name }} onClose={() => {}} />;
    }
    await render(<Harness />, { wrapper: Providers });
    await waitFor(() => expect(store.ready).toBe(true));
    await act(async () => {
      await store.signUp({ fullName: 'Lea', email: 'lea@example.com', countryCode: '+961', phone: '70111222' });
    });
    await act(async () => {
      await store.verify(DEMO_CODE);
    });

    const send = screen.getByText(t('safety.send'));
    await fireEvent.press(send);
    expect(alert).not.toHaveBeenCalled(); // no reason yet: button disabled

    await fireEvent.press(screen.getByText(t('safety.reason_no_show')));
    await fireEvent.changeText(screen.getByPlaceholderText(t('safety.note_hint')), 'Did not come on Saturday');
    await fireEvent.press(screen.getByText(t('safety.send')));
    await waitFor(() => expect(alert).toHaveBeenCalledWith(t('safety.thanks_title'), t('safety.thanks_text'), expect.any(Array)));
    alert.mockRestore();
  });
});

describe('block', () => {
  it('hides the blocked person’s page, lists them, and unblocking shows it again', async () => {
    const { result } = await signedIn();
    const p = result.current.photographers[0];
    await act(async () => {
      expect(await result.current.block({ kind: 'photographer', id: p.id, name: p.name })).toEqual({ ok: true });
    });
    expect(result.current.photographers.some((x) => x.id === p.id)).toBe(false);
    expect(result.current.isBlockedContent(p.id)).toBe(true);

    const list = await result.current.listBlocked();
    expect(list.map((b) => b.name)).toEqual([p.name]);

    await act(async () => {
      expect(await result.current.unblock(list[0].userId)).toBe(true);
    });
    expect(result.current.photographers.some((x) => x.id === p.id)).toBe(true);
  });

  it('hides a conversation when blocking from the chat', async () => {
    const { result } = await signedIn();
    const c = result.current.conversations[0];
    expect(c).toBeDefined();
    await act(async () => {
      await result.current.block({ kind: 'conversation', id: c.id, name: c.withName });
    });
    expect(result.current.conversations.some((x) => x.id === c.id)).toBe(false);
  });

  it('cannot block yourself', async () => {
    const { result } = await signedIn();
    const res = await result.current.block({ kind: 'photographer', id: MY_PHOTOGRAPHER_ID, name: 'me' });
    expect(res).toEqual({ ok: false, error: 'SELF' });
  });
});

describe('delete account', () => {
  it('removes the user and their data from the phone', async () => {
    const { result } = await signedIn();
    await act(async () => result.current.toggleSave('place', result.current.places[0].id));
    expect(result.current.saved).toHaveLength(1);
    await act(async () => {
      expect(await result.current.deleteAccount()).toBe(true);
    });
    expect(result.current.user).toBeNull();
    expect(result.current.saved).toHaveLength(0);
  });
});
