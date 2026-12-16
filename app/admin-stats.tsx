import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { DayBars } from '../src/components/DayBars';
import { Card, ChipSelect, Empty, Muted, Row, Screen, Section } from '../src/components/ui';
import { t, tOpt } from '../src/i18n';
import { nextDays } from '../src/lib/sun';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';

const PERIODS = ['7', '30', '90'] as const;
type Period = (typeof PERIODS)[number];
const ROLES = ['explorer', 'photographer', 'studio', 'creator', 'location_owner', 'agency', 'model'];

function Tile({ label, value, onPress, alert }: { label: string; value: number; onPress?: () => void; alert?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={{ flexBasis: '31%', flexGrow: 1 }}>
      <Card style={{ padding: spacing.md }}>
        <Text style={[font.h2, alert && value ? { color: colors.danger } : null]}>{value}</Text>
        <Muted numberOfLines={2}>{label}</Muted>
      </Card>
    </Pressable>
  );
}

function CountRow({ label, count, onPress }: { label: string; count: number; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress}>
      <Row style={{ justifyContent: 'space-between', paddingVertical: 6, gap: spacing.sm }}>
        <Text style={[font.body, { flex: 1 }, onPress ? { color: colors.primaryDark } : null]} numberOfLines={1}>
          {label}
        </Text>
        <Text style={font.label}>{count}</Text>
      </Row>
    </Pressable>
  );
}

/** Admin → Statistics: who uses the app, what they search, which pages they open. */
export default function AdminStats() {
  const store = useStore();
  const [period, setPeriod] = useState<Period>('30');
  const days = Number(period);
  const q = useQuery({ queryKey: ['admin-analytics', period], queryFn: () => store.adminAnalytics(days), enabled: store.isAdmin });

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  const a = q.data;

  // Sign-ups come only for days that had any: fill the others with 0 so the bars line up with dates.
  const signups = (() => {
    if (!a) return [];
    const by = new Map(a.signups.map((s) => [s.day, s.count]));
    return nextDays(days, new Date(Date.now() - (days - 1) * 86_400_000)).map((day) => ({ day, value: by.get(day) ?? 0 }));
  })();

  const pageOf = (kind: string, id: string) => {
    const list: { id: string; name: string }[] =
      kind === 'photographer' ? store.photographers : kind === 'studio' ? store.studios : kind === 'creator' ? store.creators : kind === 'place' ? store.places : [];
    const name = list.find((x) => x.id === id)?.name;
    return { name: name ?? t('admin_stats.unknown_page'), href: name ? `/${kind}/${id}` : null };
  };
  const features = a ? Object.entries(a.features).sort((x, y) => y[1] - x[1]) : [];

  return (
    <Screen edges={[]}>
      {!backendEnabled ? <Muted style={{ marginBottom: spacing.sm }}>{t('admin_stats.demo')}</Muted> : null}
      <ChipSelect options={PERIODS} value={period} onChange={(v: Period | null) => v && setPeriod(v)} allowNone={false} labelOf={(p) => t('pro_stats.last_days', { count: Number(p) })} />
      <View style={{ height: spacing.md }} />
      {q.isLoading ? <ActivityIndicator /> : null}
      {q.error ? <Empty icon="stats-chart-outline" title={t('admin.could_not_load_admin_data')} text={(q.error as Error).message} /> : null}
      {a ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Tile label={t('admin_stats.users')} value={a.users} onPress={() => router.push('/admin-users')} />
            <Tile label={t('admin_stats.inquiries')} value={a.inquiries} />
            <Tile label={t('admin_stats.whatsapp')} value={a.whatsappTaps} />
            <Tile label={t('admin_stats.reports')} value={a.reports} />
            <Tile label={t('admin_stats.reports_open')} value={a.reportsOpen} alert onPress={() => router.push('/admin-reports')} />
            <Tile label={t('admin_stats.id_queue')} value={a.verificationQueue} alert onPress={() => router.push('/admin-verifications')} />
          </View>

          <Section title={t('admin_stats.signups')}>
            {signups.some((s) => s.value) ? (
              <DayBars data={signups} valueText="admin_stats.day_signups" label={t('admin_stats.signups_label')} />
            ) : (
              <Muted>{t('admin_stats.none')}</Muted>
            )}
          </Section>

          <Section title={t('admin_stats.by_role')}>
            {ROLES.map((r) => (
              <CountRow key={r} label={t(`admin_stats.role_${r}`)} count={a.usersByRole[r] ?? 0} />
            ))}
            <Muted style={{ marginTop: 4 }}>{t('admin_stats.by_role_note')}</Muted>
          </Section>

          <Section title={t('admin_stats.top_pages')}>
            {a.topPages.length ? (
              a.topPages.map((p) => {
                const page = pageOf(p.kind, p.id);
                return (
                  <CountRow
                    key={p.kind + p.id}
                    label={`${page.name} · ${t(`admin_reports.kind_${p.kind}`)}`}
                    count={p.views}
                    onPress={page.href ? () => router.push(page.href as never) : undefined}
                  />
                );
              })
            ) : (
              <Muted>{t('admin_stats.none')}</Muted>
            )}
          </Section>

          <Section title={t('admin_stats.top_searches')}>
            {a.topSearches.length ? a.topSearches.map((s) => <CountRow key={s.term} label={s.term} count={s.count} />) : <Muted>{t('admin_stats.none')}</Muted>}
          </Section>

          <Section title={t('admin_stats.top_regions')}>
            {a.topRegions.length ? a.topRegions.map((s) => <CountRow key={s.region} label={tOpt(s.region)} count={s.count} />) : <Muted>{t('admin_stats.none')}</Muted>}
          </Section>

          <Section title={t('admin_stats.features')}>
            {features.length ? (
              features.map(([k, n]) => {
                const key = `pro_stats.source_${k}`;
                const label = t(key);
                return <CountRow key={k} label={label === key ? k : label} count={n} />;
              })
            ) : (
              <Muted>{t('admin_stats.none')}</Muted>
            )}
            <Muted style={{ marginTop: 4 }}>{t('admin_stats.features_note')}</Muted>
          </Section>
        </>
      ) : null}
    </Screen>
  );
}
