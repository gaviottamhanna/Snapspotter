import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderHook, waitFor, type RenderHookResult } from '@testing-library/react-native';
import React from 'react';
import { AppStoreProvider, useStore } from '../src/store/AppStore';

/** Wraps a test in the same providers as the app (without a server: demo mode). */
export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = React.useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <AppStoreProvider>{children}</AppStoreProvider>
    </QueryClientProvider>
  );
}

/** The store, once it has loaded what was saved on the phone. Each test starts from an empty phone. */
export async function renderStore(): Promise<RenderHookResult<ReturnType<typeof useStore>, unknown>> {
  await AsyncStorage.clear();
  const hook = await renderHook(() => useStore(), { wrapper: Providers });
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  return hook;
}
