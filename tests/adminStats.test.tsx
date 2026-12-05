import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React, { useEffect } from 'react';
import AdminStats from '../app/admin-stats';
import ProStats from '../app/pro/stats';
import { DEMO_CODE, useStore } from '../src/store/AppStore';
import { Providers } from './render';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) }, useLocalSearchParams: () => ({ kind: 'place', id: 'p1' }) }));

/** Signs in (demo admins are allowed in development builds), then shows the screen. */
function SignedIn({ children }: { children: React.ReactNode }) {
  const store = useStore();
  useEffect(() => {
    if (store.ready && !store.user)
      void (async () => {
        await store.signUp({ fullName: 'Ada', email: 'ada@example.com', countryCode: '+961', phone: '70111333' });
        await store.verify(DEMO_CODE);
      })();
  }, [store.ready, store.user]);
  return store.user ? <>{children}</> : null;
}

const wrap = (el: React.ReactElement) => (
  <Providers>
    <SignedIn>{el}</SignedIn>
  </Providers>
);

beforeEach(() => AsyncStorage.clear());

it('admin statistics show the totals, sign-ups and links to the queues', async () => {
  await render(wrap(<AdminStats />));
  await waitFor(() => expect(screen.getByText('Users by role')).toBeTruthy());
  expect(screen.getByText('Sign-ups per day')).toBeTruthy();
  expect(screen.getByText('Top searches')).toBeTruthy();
  expect(screen.getByText('sunset')).toBeTruthy();
  await fireEvent.press(screen.getByText('Reports to review'));
  expect(mockPush).toHaveBeenCalledWith('/admin-reports');
});

it('pro statistics show the tiles, chart and sources for a place', async () => {
  await render(wrap(<ProStats />));
  await waitFor(() => expect(screen.getByText('Page views')).toBeTruthy());
  expect(screen.getByText('Views per day')).toBeTruthy();
  expect(screen.getByText('How people found you')).toBeTruthy();
  expect(screen.getByText(/: \d+ views?$/)).toBeTruthy();
});
