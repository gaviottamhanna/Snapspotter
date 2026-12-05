import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Keeps answers from outside services (weather, sun times, geocoding…) on the phone for a while,
 * so opening the same place again doesn't call the service again. Saves money and data, and
 * still shows the last answer when offline.
 *
 *   const weather = await cached(`weather:${placeId}`, 60 * 60 * 1000, () => fetchWeather(lat, lng));
 */
type Entry<T> = { at: number; value: T };
const PREFIX = 'snapspotter-cache:';
const memory = new Map<string, Entry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

export async function cached<T>(key: string, maxAgeMs: number, load: () => Promise<T>, now = Date.now): Promise<T> {
  const fresh = (e?: Entry<unknown>) => !!e && now() - e.at < maxAgeMs;
  let entry = memory.get(key);
  if (!entry) {
    const raw = await AsyncStorage.getItem(PREFIX + key).catch(() => null);
    if (raw) {
      try {
        entry = JSON.parse(raw) as Entry<unknown>;
        memory.set(key, entry);
      } catch {
        // damaged entry: load again
      }
    }
  }
  if (fresh(entry)) return entry!.value as T;

  // Two screens asking at the same time share one call.
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;
  const p = load()
    .then((value) => {
      const e = { at: now(), value };
      memory.set(key, e);
      AsyncStorage.setItem(PREFIX + key, JSON.stringify(e)).catch(() => {});
      return value;
    })
    .catch((err) => {
      // Offline or the service failed: an old answer is better than nothing.
      if (entry) return entry.value as T;
      throw err;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  return p;
}

/** For tests. */
export function clearMemoryCache() {
  memory.clear();
  inFlight.clear();
}
