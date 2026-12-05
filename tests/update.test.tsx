import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';

jest.mock('../src/lib/supabase', () => ({ backendEnabled: true, supabase: null }));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0' }));
const mockSettings = jest.fn();
jest.mock('../src/lib/remote', () => ({ fetchSettings: () => mockSettings() }));

import { UpdateGate } from '../src/components/UpdateGate';

async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <UpdateGate>
        <Text>The app</Text>
      </UpdateGate>
    </QueryClientProvider>,
  );
}

describe('"Please update the app"', () => {
  it('blocks a version older than the minimum in the database', async () => {
    mockSettings.mockResolvedValue({ usdLbpRate: null, minVersion: { ios: '1.2.0', android: '1.2.0' }, storeUrls: {} });
    await show();
    expect(await screen.findByText('Please update SnapSpotter')).toBeTruthy();
    expect(screen.queryByText('The app')).toBeNull();
  });

  it('lets an up-to-date version through', async () => {
    mockSettings.mockResolvedValue({ usdLbpRate: null, minVersion: { ios: '1.0.0', android: '1.0.0' }, storeUrls: {} });
    await show();
    expect(await screen.findByText('The app')).toBeTruthy();
  });

  it('never blocks when the settings cannot be loaded (offline)', async () => {
    mockSettings.mockRejectedValue(new Error('offline'));
    await show();
    expect(await screen.findByText('The app')).toBeTruthy();
  });
});
