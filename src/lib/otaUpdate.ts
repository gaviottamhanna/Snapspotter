/**
 * Owner (13 Dec 2026): "ma nzl update". Updates used to need the app opened twice (downloaded on
 * one start, used on the next). Now, when the app opens or comes back to the screen, it checks for a
 * new update, downloads it and restarts into it straight away.
 */
import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

let running = false;
let lastCheck = 0;

export async function applyUpdateNow(force = false): Promise<'updated' | 'latest' | 'off' | 'error'> {
  if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) return 'off';
  if (running || (!force && Date.now() - lastCheck < 60_000)) return 'latest';
  running = true;
  lastCheck = Date.now();
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return 'latest';
    const res = await Updates.fetchUpdateAsync();
    if (!res.isNew) return 'latest';
    await Updates.reloadAsync();
    return 'updated';
  } catch {
    return 'error';
  } finally {
    running = false;
  }
}

/** Run at start and each time the app comes back to the screen. */
export function useOtaUpdates() {
  useEffect(() => {
    void applyUpdateNow();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void applyUpdateNow());
    return () => sub.remove();
  }, []);
}

/** "1.0.0 · 13/12 05:12" — the store version and when the update in use was published. */
export function versionLabel(nativeVersion: string | null) {
  const at = Updates.createdAt;
  const when = at && !Updates.isEmbeddedLaunch ? ` · ${at.getDate()}/${at.getMonth() + 1} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}` : '';
  return `${nativeVersion ?? ''}${when}`;
}
