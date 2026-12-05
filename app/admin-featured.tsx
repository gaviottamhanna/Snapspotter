import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Text } from 'react-native';
import { Badge, Button, Card, Empty, Muted, Row, Screen, formatDate } from '../src/components/ui';
import { t, tOpt } from '../src/i18n';
import type { AdminFeatured } from '../src/lib/remote';
import { useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';

const DAYS = [7, 30] as const;

/** Admin → Featured places: owners' requests and places featured now. Payment is arranged outside the app. */
export default function AdminFeatured() {
  const store = useStore();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const list = useQuery({ queryKey: ['admin-featured'], queryFn: () => store.adminFeaturedPlaces(), enabled: store.isAdmin });
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ['admin-featured'] });
    } catch (e) {
      Alert.alert(t('admin_featured.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const row = (r: AdminFeatured) => (
    <Card key={r.placeId} style={{ marginBottom: spacing.md, gap: 6 }}>
      <Row style={{ gap: spacing.xs, flexWrap: 'wrap' }}>
        {r.requestId ? <Badge label={t('admin_featured.requested')} color={colors.goldText} /> : null}
        {r.featuredUntil ? <Badge label={t('admin_featured.until', { date: formatDate(r.featuredUntil) })} color={colors.success} /> : null}
      </Row>
      <Text style={font.h3}>{r.name}</Text>
      <Muted>{[tOpt(r.region), r.ownerName].filter(Boolean).join(' · ')}</Muted>
      {r.requestedAt ? <Muted>{t('admin_featured.asked_on', { date: formatDate(r.requestedAt) })}</Muted> : null}
      {r.note ? <Text style={[font.small, { fontStyle: 'italic' }]}>{`— ${r.note}`}</Text> : null}
      <Button small variant="secondary" icon="open-outline" title={t('admin.open')} onPress={() => router.push(`/place/${r.placeId}`)} />
      <Row style={{ gap: spacing.sm }}>
        {DAYS.map((d) => (
          <Button
            key={d}
            small
            style={{ flex: 1 }}
            title={t('admin_featured.feature_days', { count: d })}
            loading={busy === r.placeId + d}
            onPress={() => run(r.placeId + d, () => store.adminFeaturePlace(r.placeId, d))}
          />
        ))}
      </Row>
      <Row style={{ gap: spacing.sm }}>
        {r.featuredUntil ? (
          <Button small variant="secondary" style={{ flex: 1 }} title={t('admin_featured.stop')} loading={busy === r.placeId + 'stop'} onPress={() => run(r.placeId + 'stop', () => store.adminFeaturePlace(r.placeId, 0))} />
        ) : null}
        {r.requestId ? (
          <Button small variant="ghost" style={{ flex: 1 }} title={t('admin_featured.decline')} loading={busy === r.placeId + 'no'} onPress={() => run(r.placeId + 'no', () => store.adminDeclineFeature(r.requestId!))} />
        ) : null}
      </Row>
    </Card>
  );

  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.md }}>{t('admin_featured.intro')}</Muted>
      {list.isLoading ? <ActivityIndicator /> : null}
      {list.error ? <Empty icon="alert-circle-outline" title={t('admin.could_not_load_admin_data')} text={(list.error as Error).message} /> : null}
      {list.data && !list.data.length ? <Empty icon="sparkles-outline" title={t('admin_featured.none')} /> : null}
      {list.data?.map(row)}
    </Screen>
  );
}
