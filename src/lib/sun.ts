import * as SunCalc from 'suncalc';

/**
 * Sun times and position for a place, in Lebanon time (Asia/Beirut). Uses suncalc 2
 * (angles in degrees, azimuth from north; times can be null when an event doesn't happen).
 *
 * Lebanon time is computed here instead of relying on the phone's time-zone data, so the times are
 * right on every phone: UTC+2, and UTC+3 (summer time) from the last Sunday of March to the last
 * Sunday of October, switching at midnight. If Lebanon changes its rule, change `beirutOffsetHours`.
 */

// Blue hour: the sun between 4° and 6° below the horizon.
SunCalc.addTime(-4, 'blueHourMorningEnd', 'blueHourEveningStart');

const lastSundayUTC = (year: number, month: number) => {
  const d = new Date(Date.UTC(year, month + 1, 0)); // last day of the month
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d;
};

/** Hours to add to UTC to get Lebanon time at this moment. */
export function beirutOffsetHours(at: Date): 2 | 3 {
  const y = at.getUTCFullYear();
  // Switch at 00:00 local: in March local midnight = 22:00 UTC the day before; in October 21:00 UTC.
  const start = lastSundayUTC(y, 2).getTime() - 2 * 3600_000;
  const end = lastSundayUTC(y, 9).getTime() - 3 * 3600_000;
  const t = at.getTime();
  return t >= start && t < end ? 3 : 2;
}

const pad = (n: number) => String(n).padStart(2, '0');
const shifted = (at: Date) => new Date(at.getTime() + beirutOffsetHours(at) * 3600_000);

/** "YYYY-MM-DD" of this moment in Lebanon. */
export function beirutDay(at: Date = new Date()): string {
  const s = shifted(at);
  return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`;
}

/** "18:42" in Lebanon time. */
export function beirutTime(at: Date | null): string {
  if (!at || Number.isNaN(at.getTime())) return '—';
  const s = shifted(at);
  return `${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}`;
}

/** Noon in Lebanon on that day (the moment suncalc uses to pick the day). */
export function beirutNoon(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, 10));
  return new Date(Date.UTC(y, m - 1, d, 12 - beirutOffsetHours(guess)));
}

/** The next `count` days in Lebanon, starting today. */
export function nextDays(count: number, from: Date = new Date()): string[] {
  const start = beirutNoon(beirutDay(from));
  return Array.from({ length: count }, (_, i) => beirutDay(new Date(start.getTime() + i * 86_400_000)));
}

type Span = [Date | null, Date | null];
export type SunDay = {
  blueMorning: Span;
  sunrise: Date | null;
  goldenMorning: Span;
  solarNoon: Date;
  goldenEvening: Span;
  sunset: Date | null;
  blueEvening: Span;
};

const asDate = (v: unknown) => (v instanceof Date && !Number.isNaN(v.getTime()) ? v : null);

export function sunDay(day: string, lat: number, lng: number): SunDay {
  const noon = beirutNoon(day);
  const tm = SunCalc.getTimes(noon, lat, lng, 0, beirutOffsetHours(noon) * 60);
  return {
    blueMorning: [asDate(tm.dawn), asDate(tm.blueHourMorningEnd)],
    sunrise: asDate(tm.sunrise),
    goldenMorning: [asDate(tm.sunrise), asDate(tm.goldenHourEnd)],
    solarNoon: tm.solarNoon,
    goldenEvening: [asDate(tm.goldenHour), asDate(tm.sunset)],
    sunset: asDate(tm.sunset),
    blueEvening: [asDate(tm.blueHourEveningStart), asDate(tm.dusk)],
  };
}

export const DIRECTIONS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
export type Direction = (typeof DIRECTIONS)[number];
export type Light = 'night' | 'blue' | 'golden' | 'soft' | 'bright' | 'harsh';
export type Height = 'below' | 'low' | 'mid' | 'high';

export type SunNow = {
  /** Degrees from north, clockwise (90 = east). */
  azimuth: number;
  /** Degrees above the horizon (negative = below). */
  altitude: number;
  direction: Direction;
  height: Height;
  light: Light;
};

export function sunNow(at: Date, lat: number, lng: number): SunNow {
  const p = SunCalc.getPosition(at, lat, lng);
  const azimuth = ((p.azimuth % 360) + 360) % 360;
  const altitude = p.altitude;
  const direction = DIRECTIONS[Math.round(azimuth / 45) % 8];
  const height: Height = altitude < 0 ? 'below' : altitude < 20 ? 'low' : altitude < 45 ? 'mid' : 'high';
  const light: Light =
    altitude < -6 ? 'night' : altitude < -4 ? 'blue' : altitude < 6 ? 'golden' : altitude < 20 ? 'soft' : altitude < 45 ? 'bright' : 'harsh';
  return { azimuth, altitude, direction, height, light };
}
