import AsyncStorage from '@react-native-async-storage/async-storage';
import { cached, clearMemoryCache } from '../src/lib/cache';

describe('cached', () => {
  beforeEach(async () => {
    clearMemoryCache();
    await AsyncStorage.clear();
  });

  it('calls the service once while the answer is fresh, again when it is old', async () => {
    let t = 1_000;
    const load = jest.fn(async () => ({ temp: 21 }));
    expect(await cached('weather:p1', 60_000, load, () => t)).toEqual({ temp: 21 });
    t += 30_000;
    await cached('weather:p1', 60_000, load, () => t);
    expect(load).toHaveBeenCalledTimes(1);
    t += 60_000;
    await cached('weather:p1', 60_000, load, () => t);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('remembers answers after the app restarts (saved on the phone)', async () => {
    const load = jest.fn(async () => 'sunny');
    await cached('w', 60_000, load);
    clearMemoryCache();
    expect(await cached('w', 60_000, load)).toBe('sunny');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('shares one call between screens asking at the same time', async () => {
    const load = jest.fn(async () => 1);
    await Promise.all([cached('k', 1000, load), cached('k', 1000, load), cached('k', 1000, load)]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('shows the old answer when offline', async () => {
    let t = 0;
    await cached('k2', 1000, async () => 'old', () => t);
    t = 5000;
    expect(await cached('k2', 1000, async () => Promise.reject(new Error('offline')), () => t)).toBe('old');
  });
});
