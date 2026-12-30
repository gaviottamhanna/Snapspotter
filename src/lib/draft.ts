import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef } from 'react';

/**
 * Owner, 30 Dec 2026: "save what people fill in so they don't have to type it all again".
 * A form's answers are kept on the device while the person types. If saving fails, or they leave
 * and come back, the form is filled in again. The draft is removed once the form is saved.
 * Photos that only exist for this visit (web blob: or data: addresses) are not kept.
 */
const PREFIX = 'draft:v1:';

export const keepablePhoto = (u: string | null | undefined): u is string => !!u && !/^(blob|data):/.test(u);

export async function clearDraft(key: string) {
  await AsyncStorage.removeItem(PREFIX + key).catch(() => undefined);
}

/**
 * key: null while the form is not ready to use a draft (for example while it loads).
 * restore: called once with the kept answers, when there are any.
 */
export function useFormDraft<T extends object>(key: string | null, value: T, restore: (draft: T) => void) {
  const restored = useRef<string | null>(null);
  const restoreRef = useRef(restore);
  restoreRef.current = restore;

  useEffect(() => {
    if (!key || restored.current === key) return;
    let alive = true;
    AsyncStorage.getItem(PREFIX + key)
      .then((raw) => {
        if (!alive) return;
        if (raw) {
          try {
            restoreRef.current(JSON.parse(raw) as T);
          } catch {
            // A broken draft is ignored.
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) restored.current = key;
      });
    return () => {
      alive = false;
    };
  }, [key]);

  const json = JSON.stringify(value);
  useEffect(() => {
    if (!key || restored.current !== key) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(PREFIX + key, json).catch(() => undefined);
    }, 400);
    return () => clearTimeout(timer);
  }, [key, json]);
}
