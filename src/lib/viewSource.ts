import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

/**
 * Where a page view came from, for the pros' statistics ("people found you through Search,
 * the map, the place Raouche Rocks…"). Each list screen says what it is while it is on screen;
 * a page that opens reads it once. Only the screen name and the search words are kept —
 * nothing about the person.
 */
type Source = { source: string; term?: string };
let current: Source | null = null;

export function setViewSource(source: string, term?: string) {
  current = { source, term: term?.trim() || undefined };
}

/** The screen the visitor came from (then forgotten, so a later view is not counted twice). */
export function takeViewSource(): Source {
  const s = current ?? { source: 'link' };
  current = null;
  return s;
}

/** For list screens: mark this screen as the source while it is focused, and report its use once per visit. */
export function useViewSource(source: string, onFocus?: () => void) {
  useFocusEffect(
    useCallback(() => {
      setViewSource(source);
      onFocus?.();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [source]),
  );
}
