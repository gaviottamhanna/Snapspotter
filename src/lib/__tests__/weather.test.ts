import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forecastUrl, parseForecast, skyOf, weatherIcon } from '../weather';

// Shape of a real Open-Meteo answer (https://open-meteo.com/en/docs), shortened to 2 days.
const SAMPLE = {
  latitude: 33.875,
  longitude: 35.5,
  timezone: 'Asia/Beirut',
  daily_units: { temperature_2m_max: '°C', cloud_cover_mean: '%' },
  current: { time: '2026-12-05T14:00', temperature_2m: 15.6, weather_code: 2, cloud_cover: 40, wind_speed_10m: 9.4 },
  daily: {
    time: ['2026-12-05', '2026-12-06'],
    temperature_2m_max: [19.4, 17.1],
    temperature_2m_min: [12.2, 11.8],
    precipitation_probability_max: [5, 80],
    cloud_cover_mean: [12, 91],
    wind_speed_10m_max: [14.3, 31.9],
    weather_code: [1, 63],
  },
};

test('builds the Open-Meteo URL for Lebanon time with the daily values we show', () => {
  const u = forecastUrl(33.8938, 35.5018);
  assert.match(u, /latitude=33\.89&longitude=35\.50/);
  assert.match(u, /timezone=Asia%2FBeirut/);
  assert.match(u, /forecast_days=8/);
  assert.match(u, /current=temperature_2m,weather_code,cloud_cover,wind_speed_10m/);
  for (const v of ['cloud_cover_mean', 'precipitation_probability_max', 'wind_speed_10m_max']) assert.ok(u.includes(v));
});

test('parses one row per day', () => {
  const f = parseForecast(SAMPLE, 1);
  assert.equal(f.days.length, 2);
  assert.deepEqual(f.days[1], { day: '2026-12-06', tempMax: 17, tempMin: 12, rainChance: 80, cloudCover: 91, windMax: 32, code: 63 });
  assert.deepEqual(f.now, { temp: 16, code: 2, cloudCover: 40, wind: 9 });
  assert.equal(parseForecast({ daily: SAMPLE.daily }).now, undefined);
  assert.throws(() => parseForecast({ error: true }));
});

test('cloud cover in words and icons', () => {
  assert.equal(skyOf(12), 'clear');
  assert.equal(skyOf(40), 'some_clouds');
  assert.equal(skyOf(91), 'overcast');
  assert.equal(weatherIcon(1, 12), 'sunny-outline');
  assert.equal(weatherIcon(63, 91), 'rainy-outline');
  assert.equal(weatherIcon(95, 100), 'thunderstorm-outline');
});
