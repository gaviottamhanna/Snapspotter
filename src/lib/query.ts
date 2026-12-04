import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';
import { watchOnline } from './network';
import { backoff, isTransient } from './sync';

/**
 * Server data cache (TanStack Query), saved to the phone so the app opens with the last
 * places, photographers and forecasts even with no connection.
 *
 * - `networkMode: 'offlineFirst'`: show saved data at once, fetch when a connection exists.
 * - Failed reads retry with growing delays (2s, 4s, 8s…), only when the error is a
 *   network problem; a refused request fails at once so the screen can say so.
 * - Saved data is kept 7 days.
 */

const DAY = 24 * 60 * 60_000;
const MAX_RETRIES = 4;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: 'offlineFirst',
      gcTime: 7 * DAY,
      staleTime: 5 * 60_000,
      retry: (count, err) => count < MAX_RETRIES && isTransient(err),
      retryDelay: (attempt) => backoff(attempt + 1),
      refetchOnReconnect: true,
    },
  },
});

export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'snapspotter-query-cache-v1',
  throttleTime: 2000,
});

export const persistOptions = {
  persister: queryPersister,
  maxAge: 7 * DAY,
  // Bump when the shape of cached data changes, so old copies are thrown away.
  buster: 'v1',
};

/* Tell TanStack Query when the phone goes on/offline and when the app comes back. */
onlineManager.setEventListener((setOnline) => watchOnline(setOnline));
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (st) => focusManager.setFocused(st === 'active'));
}
