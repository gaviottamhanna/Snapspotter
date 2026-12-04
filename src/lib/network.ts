import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Connection state. `isInternetReachable` is null while NetInfo is still checking, so
 * only a definite "no" counts as offline (Lebanese mobile data often reports late).
 */
export const isOnlineState = (s: { isConnected: boolean | null; isInternetReachable?: boolean | null }) =>
  s.isConnected !== false && s.isInternetReachable !== false;

/** Calls `fn(online)` now and on every change. Returns an unsubscribe function. */
export function watchOnline(fn: (online: boolean) => void): () => void {
  if (Platform.OS === 'web') {
    // The browser's own events are the reliable signal on the web.
    const update = () => fn(globalThis.navigator?.onLine !== false);
    update();
    globalThis.addEventListener?.('online', update);
    globalThis.addEventListener?.('offline', update);
    return () => {
      globalThis.removeEventListener?.('online', update);
      globalThis.removeEventListener?.('offline', update);
    };
  }
  return NetInfo.addEventListener((s) => fn(isOnlineState(s)));
}

export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => watchOnline(setOnline), []);
  return online;
}

/** Calls `fn` each time the connection comes back after being lost. */
export function onReconnect(fn: () => void) {
  let wasOnline = true;
  return watchOnline((online) => {
    if (online && !wasOnline) fn();
    wasOnline = online;
  });
}
