import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { locale, t } from '../i18n';
import { beirutDay, beirutNoon, beirutTime, nextDays, sunDay, sunNow } from '../lib/sun';
import { WEATHER_MAX_AGE, fetchForecast, skyOf, weatherIcon, type DayWeather, type NowWeather } from '../lib/weather';
import type { Coords } from '../types';
import { colors, font, radius, spacing } from '../theme';
import { Card, Muted, Row, Section } from './ui';

/** How far ahead the day picker goes (sun times are known for any date; the forecast is 7 days). */
const DAYS_AHEAD = 90;
const SUN = '#F5A623';

const dayLabel = (day: string) => {
  const d = beirutNoon(day);
  return {
    weekday: d.toLocaleDateString(locale, { weekday: 'short' }),
    date: d.toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
  };
};

/** Where the sun is now, relative to north. */
function Compass({ azimuth, below }: { azimuth: number; below: boolean }) {
  const size = 64;
  return (
    <View
      accessibilityLabel={t('sun.compass_label', { degrees: Math.round(azimuth) })}
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={[font.small, { position: 'absolute', top: 2, fontWeight: '700', color: colors.textMuted }]}>{t('sun.north_short')}</Text>
      {/* The compass shows real directions, so it does not flip in right-to-left layouts. */}
      <View style={{ width: size, height: size, alignItems: 'center', transform: [{ rotate: `${azimuth}deg` }] }}>
        <Ionicons name="sunny" size={16} color={below ? colors.textMuted : SUN} style={{ marginTop: 8 }} />
        <View style={{ width: 2, height: size / 2 - 24, backgroundColor: below ? colors.textMuted : SUN }} />
      </View>
    </View>
  );
}

function TimeRow({ icon, label, value, color }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; color: string }) {
  return (
    <Row style={{ paddingVertical: 6, gap: spacing.sm }}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[font.body, { flex: 1 }]}>{label}</Text>
      <Text style={[font.label, { writingDirection: 'ltr' }]}>{value}</Text>
    </Row>
  );
}

/** "4:30 PM" in Lebanon time (owner, 15 Dec 2026: easier to read than 16:30). */
function clock(at: Date | null): string {
  const s = beirutTime(at);
  const m = s.match(/^(\d{2}):(\d{2})$/);
  if (!m) return s;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${t(h < 12 ? 'sun.am' : 'sun.pm')}`;
}

/** The weather right now (today only). */
function NowCard({ n }: { n: NowWeather }) {
  const sky = skyOf(n.cloudCover);
  return (
    <Card style={{ marginTop: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <Ionicons name={weatherIcon(n.code, n.cloudCover) as never} size={36} color={colors.text} />
      <View style={{ flex: 1 }}>
        <Text style={font.h3}>{t('weather.now', { temp: n.temp ?? '—' })}</Text>
        <Muted>{[sky ? t(`weather.sky_${sky}`) : null, n.wind != null ? t('weather.wind', { value: n.wind }) : null].filter(Boolean).join(' · ')}</Muted>
      </View>
    </Card>
  );
}

function WeatherCard({ w, title }: { w: DayWeather; title?: string }) {
  const sky = skyOf(w.cloudCover);
  return (
    <Card style={{ marginTop: spacing.md, gap: 6 }}>
      {title ? <Muted>{title}</Muted> : null}
      <Row style={{ gap: spacing.md }}>
        <Ionicons name={weatherIcon(w.code, w.cloudCover) as never} size={36} color={colors.text} />
        <View style={{ flex: 1 }}>
          <Text style={font.h3}>{sky ? t(`weather.sky_${sky}`) : t('weather.unknown')}</Text>
          {w.tempMax != null && w.tempMin != null ? <Muted>{t('weather.temps', { max: w.tempMax, min: w.tempMin })}</Muted> : null}
        </View>
      </Row>
      <Row style={{ gap: spacing.lg, flexWrap: 'wrap' }}>
        {w.cloudCover != null ? <Text style={[font.label]}>{t('weather.clouds', { value: w.cloudCover })}</Text> : null}
        {w.rainChance != null ? <Text style={font.body}>{t('weather.rain', { value: w.rainChance })}</Text> : null}
        {w.windMax != null ? <Text style={font.body}>{t('weather.wind', { value: w.windMax })}</Text> : null}
      </Row>
    </Card>
  );
}

/**
 * "Light and weather" on a place page: pick a day; sun position now (today), sunrise, golden hours,
 * sunset and blue hours in Lebanon time; the forecast for that day when it is within 7 days.
 */
export function SunWeather({ coords }: { coords: Coords }) {
  const days = useMemo(() => nextDays(DAYS_AHEAD), []);
  const [day, setDay] = useState(days[0]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const { latitude: lat, longitude: lng } = coords;
  const sun = useMemo(() => sunDay(day, lat, lng), [day, lat, lng]);
  const isToday = day === beirutDay(now);
  const pos = isToday ? sunNow(now, lat, lng) : null;
  const weather = useQuery({ queryKey: ['weather', lat.toFixed(2), lng.toFixed(2)], queryFn: () => fetchForecast(lat, lng), staleTime: WEATHER_MAX_AGE, refetchInterval: WEATHER_MAX_AGE, retry: 1 });
  const byDay = new Map((weather.data?.days ?? []).map((w) => [w.day, w]));
  const w = byDay.get(day);
  const span = (s: [Date | null, Date | null]) => `${clock(s[0])} – ${clock(s[1])}`;

  return (
    <Section title={t('sun.title')}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}>
        {days.map((d, i) => {
          const sel = d === day;
          const l = dayLabel(d);
          const dw = byDay.get(d);
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
              onPress={() => setDay(d)}
              style={{
                width: 64,
                paddingVertical: spacing.sm,
                alignItems: 'center',
                gap: 2,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: sel ? colors.text : colors.border,
                backgroundColor: sel ? colors.text : colors.white,
              }}
            >
              <Text style={[font.small, { color: sel ? colors.white : colors.textMuted }]}>{i === 0 ? t('sun.today') : l.weekday}</Text>
              <Text style={[font.label, { color: sel ? colors.white : colors.text }]}>{l.date}</Text>
              {dw ? <Ionicons name={weatherIcon(dw.code, dw.cloudCover) as never} size={16} color={sel ? colors.white : colors.textMuted} /> : <View style={{ height: 16 }} />}
            </Pressable>
          );
        })}
      </ScrollView>

      {pos ? (
        <Card style={{ marginTop: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Compass azimuth={pos.azimuth} below={pos.altitude < 0} />
          <View style={{ flex: 1 }}>
            <Text style={font.h3}>
              {pos.altitude < 0 ? t('sun.below_horizon') : t('sun.now', { direction: t(`sun.dir_${pos.direction}`), height: t(`sun.height_${pos.height}`) })}
            </Text>
            <Muted>{t(`sun.light_${pos.light}`)}</Muted>
          </View>
        </Card>
      ) : null}

      <View style={{ marginTop: spacing.md }}>
        <TimeRow icon="moon-outline" label={t('sun.blue_morning')} value={span(sun.blueMorning)} color={colors.info} />
        <TimeRow icon="sunny-outline" label={t('sun.sunrise')} value={clock(sun.sunrise)} color={SUN} />
        <TimeRow icon="partly-sunny-outline" label={t('sun.golden_morning')} value={span(sun.goldenMorning)} color={SUN} />
        <TimeRow icon="partly-sunny" label={t('sun.golden_evening')} value={span(sun.goldenEvening)} color={SUN} />
        <TimeRow icon="sunny" label={t('sun.sunset')} value={clock(sun.sunset)} color={colors.danger} />
        <TimeRow icon="moon" label={t('sun.blue_evening')} value={span(sun.blueEvening)} color={colors.info} />
        <Muted style={{ marginTop: 4 }}>{t('sun.lebanon_time')}</Muted>
      </View>

      {isToday && weather.data?.now ? <NowCard n={weather.data.now} /> : null}
      {w ? (
        <WeatherCard w={w} title={isToday && weather.data?.now ? t('weather.today_forecast') : undefined} />
      ) : weather.isLoading ? (
        <ActivityIndicator style={{ marginTop: spacing.md }} />
      ) : weather.error && !weather.data ? (
        <Muted style={{ marginTop: spacing.md }}>{t('weather.unavailable')}</Muted>
      ) : weather.data ? (
        <Muted style={{ marginTop: spacing.md }}>{t('weather.too_far')}</Muted>
      ) : null}
      {weather.data ? <Muted style={{ marginTop: 4 }}>{t('weather.source', { time: clock(new Date(weather.data.fetchedAt)) })}</Muted> : null}
    </Section>
  );
}
