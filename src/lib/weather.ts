import { cached } from './cache';

/**
 * The weather now and the 7-day forecast for a place from Open-Meteo (free, no key). Cached on the phone for 15 minutes per
 * area (coordinates rounded to about 1 km, so nearby places share one call), and the last answer
 * is shown when offline.
 */
export type DayWeather = {
  /** "YYYY-MM-DD" in Lebanon time. */
  day: string;
  tempMax: number | null;
  tempMin: number | null;
  /** Highest chance of rain that day, %. */
  rainChance: number | null;
  /** Average cloud cover, %. */
  cloudCover: number | null;
  /** Strongest wind, km/h. */
  windMax: number | null;
  /** WMO weather code (0 clear … 99 thunderstorm). */
  code: number | null;
};
/** The weather right now at the place (Open-Meteo "current", updated every 15 minutes). */
export type NowWeather = { temp: number | null; code: number | null; cloudCover: number | null; wind: number | null };
export type Forecast = { fetchedAt: number; days: DayWeather[]; now?: NowWeather };

const DAILY = ['temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max', 'cloud_cover_mean', 'wind_speed_10m_max', 'weather_code'];
const CURRENT = ['temperature_2m', 'weather_code', 'cloud_cover', 'wind_speed_10m'];
/** Owner (15 Dec 2026): weather must be live: refreshed every 15 minutes at most. */
export const WEATHER_MAX_AGE = 15 * 60 * 1000;

export function forecastUrl(lat: number, lng: number) {
  return (
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${lat.toFixed(2)}&longitude=${lng.toFixed(2)}` +
    `&daily=${DAILY.join(',')}&current=${CURRENT.join(',')}&timezone=Asia%2FBeirut&forecast_days=8&wind_speed_unit=kmh`
  );
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);

/** Turn Open-Meteo's answer into one row per day. */
export function parseForecast(json: any, fetchedAt = Date.now()): Forecast {
  const d = json?.daily;
  if (!d || !Array.isArray(d.time)) throw new Error('Unexpected weather answer');
  const c = json?.current;
  return {
    fetchedAt,
    now: c ? { temp: num(c.temperature_2m), code: num(c.weather_code), cloudCover: num(c.cloud_cover), wind: num(c.wind_speed_10m) } : undefined,
    days: d.time.map((day: string, i: number) => ({
      day,
      tempMax: num(d.temperature_2m_max?.[i]),
      tempMin: num(d.temperature_2m_min?.[i]),
      rainChance: num(d.precipitation_probability_max?.[i]),
      cloudCover: num(d.cloud_cover_mean?.[i]),
      windMax: num(d.wind_speed_10m_max?.[i]),
      code: num(d.weather_code?.[i]),
    })),
  };
}

export async function fetchForecast(lat: number, lng: number, fetcher: typeof fetch = fetch): Promise<Forecast> {
  return cached(`weather:${lat.toFixed(2)},${lng.toFixed(2)}`, WEATHER_MAX_AGE, async () => {
    const res = await fetcher(forecastUrl(lat, lng));
    if (!res.ok) throw new Error(`Weather service: ${res.status}`);
    return parseForecast(await res.json());
  });
}

/** Cloud cover in words: what matters for photos. */
export type Sky = 'clear' | 'some_clouds' | 'cloudy' | 'overcast';
export const skyOf = (cloud: number | null): Sky | null =>
  cloud == null ? null : cloud < 20 ? 'clear' : cloud < 50 ? 'some_clouds' : cloud < 85 ? 'cloudy' : 'overcast';

/** An icon for the WMO code. */
export function weatherIcon(code: number | null, cloud: number | null): string {
  if (code == null) return 'partly-sunny-outline';
  if (code >= 95) return 'thunderstorm-outline';
  if (code >= 71 && code <= 86 && code !== 80 && code !== 81 && code !== 82) return 'snow-outline';
  if (code >= 51) return 'rainy-outline';
  if (code >= 45) return 'cloud-outline'; // fog
  const sky = skyOf(cloud);
  return sky === 'clear' ? 'sunny-outline' : sky === 'some_clouds' ? 'partly-sunny-outline' : 'cloudy-outline';
}
