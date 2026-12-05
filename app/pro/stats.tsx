import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { DayBars } from '../../src/components/DayBars';
import { Stars } from '../../src/components/Reviews';
import { Button, Card, ChipSelect, Empty, Muted, ProBadge, Row, Screen, Section } from '../../src/components/ui';
import { t, tOpt } from '../../src/i18n';
import { MY_CREATOR_ID, MY_PHOTOGRAPHER_ID, MY_STUDIO_ID, useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

type Kind = 'photographer' | 'studio' | 'creator' | 'place';
const PERIODS = ['7', '30', '90'] as const;
type Period = (typeof PERIODS)[number];

function Tile({ label, value }: { label: string; value: number | string }) {
  return (
    <Card style={{ flexBasis: '31%', flexGrow: 1, padding: spacing.md }}>
      <Text style={font.h2}>{value}</Text>
      <Muted numberOfLines={2}>{label}</Muted>
    </Card>
  );
}

const sourceLabel = (source: string, placeName: (id: string) => string | undefined) => {
  if (source.startsWith('place:')) {
    const name = placeName(source.slice(6));
    return name ? t('pro_stats.source_place', { name }) : t('pro_stats.source_a_place');
  }
  const key = `pro_stats.source_${source}`;
  const text = t(key);
  return text === key ? source : text;
};

/** Statistics for one of my pages: Account → Pro dashboard → Statistics (or My locations). */
export default function ProStats() {
  const params = useLocalSearchParams<{ kind?: Kind; id?: string }>();
  const kind: Kind = params.kind ?? 'photographer';
  const id = params.id ?? (kind === 'photographer' ? MY_PHOTOGRAPHER_ID : kind === 'studio' ? MY_STUDIO_ID : MY_CREATOR_ID);
  const store = useStore();
  const [period, setPeriod] = useState<Period>('30');
  const stats = useQuery({ queryKey: ['page-stats', kind, id, period], queryFn: () => store.pageStats(kind, id, Number(period)) });
  const placeName = (pid: string) => store.places.find((p) => p.id === pid)?.name;
  const s = stats.data;

  return (
    <Screen edges={[]}>
      <ChipSelect options={PERIODS} value={period} onChange={(v: Period | null) => v && setPeriod(v)} allowNone={false} labelOf={(p) => t('pro_stats.last_days', { count: Number(p) })} />
      <View style={{ height: spacing.md }} />
      {stats.isLoading ? <ActivityIndicator /> : null}
      {stats.error ? <Empty icon="stats-chart-outline" title={t('pro_stats.unavailable')} text={(stats.error as Error).message} /> : null}
      {s?.limited ? (
        // Basic plan: only the view count (Section 9); everything else comes with Pro.
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Tile label={t('pro_stats.views')} value={s.views} />
          </View>
          <Card style={{ marginTop: spacing.lg, gap: spacing.sm }}>
            <Row style={{ gap: spacing.sm }}>
              <ProBadge />
              <Text style={[font.h3, { flex: 1 }]}>{t('pro_stats.upgrade_title')}</Text>
            </Row>
            <Muted>{t('pro_stats.upgrade_text')}</Muted>
            <Button title={t('pro_stats.upgrade')} small onPress={() => router.push({ pathname: '/pro/subscription', params: { kind } })} />
          </Card>
        </>
      ) : s ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Tile label={t('pro_stats.views')} value={s.views} />
            <Tile label={t('pro_stats.visitors')} value={s.visitors} />
            <Tile label={t('pro_stats.inquiries')} value={s.inquiries} />
            <Tile label={t('pro_stats.whatsapp')} value={s.whatsapp} />
            <Tile label={t('pro_stats.instagram')} value={s.instagram} />
            <Tile label={t('pro_stats.saves')} value={s.saves} />
          </View>

          <Section title={t('pro_stats.views_per_day')}>
            {s.views ? <DayBars data={s.daily.map((d) => ({ day: d.day, value: d.views }))} valueText="pro_stats.day_views" label={t('pro_stats.chart_label')} /> : <Muted>{t('pro_stats.no_views')}</Muted>}
          </Section>

          <Section title={t('pro_stats.rating')}>
            {s.reviews ? (
              <Row style={{ gap: spacing.sm }}>
                <Text style={font.h2}>{(s.rating ?? 0).toFixed(1)}</Text>
                <View>
                  <Stars value={s.rating ?? 0} size={16} />
                  <Muted>{t('reviews.count', { count: s.reviews })}</Muted>
                </View>
              </Row>
            ) : (
              <Muted>{t('reviews.none')}</Muted>
            )}
            {s.periodReviews ? (
              <Muted style={{ marginTop: spacing.xs }}>
                {t('pro_stats.period_rating', { rating: (s.periodRating ?? 0).toFixed(1), count: s.periodReviews })}
              </Muted>
            ) : null}
          </Section>

          <Section title={t('pro_stats.how_found')}>
            {s.sources.length ? (
              s.sources.map((x) => (
                <Row key={x.source} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                  <Text style={font.body}>{sourceLabel(x.source, placeName)}</Text>
                  <Text style={font.label}>{x.count}</Text>
                </Row>
              ))
            ) : (
              <Muted>{t('pro_stats.no_views')}</Muted>
            )}
          </Section>

          {s.terms.length ? (
            <Section title={t('pro_stats.search_words')}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {s.terms.map((x) => (
                  <View key={x.term} style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.surface }}>
                    <Text style={font.small}>{`${tOpt(x.term)} · ${x.count}`}</Text>
                  </View>
                ))}
              </View>
            </Section>
          ) : null}

          <Muted style={{ marginTop: spacing.xl }}>{t('pro_stats.privacy')}</Muted>
        </>
      ) : null}
    </Screen>
  );
}
