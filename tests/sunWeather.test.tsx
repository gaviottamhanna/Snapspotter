import { render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { SunWeather } from '../src/components/SunWeather';
import { clearMemoryCache } from '../src/lib/cache';
import { nextDays } from '../src/lib/sun';
import { Providers } from './render';

const RAOUCHE = { latitude: 33.889, longitude: 35.471 };

describe('light and weather on a place', () => {
  beforeEach(() => clearMemoryCache());

  it('shows sun times in Lebanon time and the forecast with cloud cover', async () => {
    const [today, tomorrow] = nextDays(2);
    const fetchMock = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        daily: {
          time: [today, tomorrow],
          temperature_2m_max: [19.4, 17.1],
          temperature_2m_min: [12.2, 11.8],
          precipitation_probability_max: [5, 80],
          cloud_cover_mean: [12, 91],
          wind_speed_10m_max: [14.3, 31.9],
          weather_code: [1, 63],
        },
      }),
    }));
    (global as any).fetch = fetchMock;

    await render(<SunWeather coords={RAOUCHE} />, { wrapper: Providers });
    expect(screen.getByText('Sunset')).toBeTruthy();
    expect(screen.getByText('Golden hour (evening)')).toBeTruthy();
    expect(screen.getByText('Blue hour (evening)')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Clouds 12%')).toBeTruthy());
    expect(screen.getByText('Clear sky')).toBeTruthy();
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain('api.open-meteo.com');
  });

  it('explains when the weather service cannot be reached', async () => {
    (global as any).fetch = jest.fn(async () => {
      throw new Error('offline');
    });
    await render(<SunWeather coords={{ latitude: 34.1, longitude: 35.65 }} />, { wrapper: Providers });
    expect(screen.getByText('Sunrise')).toBeTruthy(); // sun times still work offline
    await waitFor(() => expect(screen.getByText(/Weather forecast unavailable/)).toBeTruthy(), { timeout: 4000 });
  });
});
