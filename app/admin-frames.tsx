import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Photo } from '../src/components/Photo';
import { Empty, Muted, Row } from '../src/components/ui';
import { t } from '../src/i18n';
import { gearPrice, pendingFrames } from '../src/lib/gear';
import { useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

/** Admin → Frames to approve (owner, 13 Dec 2026). Tap one to approve or decline it. */
export default function AdminFrames() {
  const store = useStore();
  const q = useQuery({ queryKey: ['admin-frames'], queryFn: pendingFrames, enabled: store.isAdmin });
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  const items = q.data ?? [];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      refreshControl={<RefreshControl refreshing={q.isFetching} onRefresh={() => void q.refetch()} />}>
      <Muted>{t('frames.admin_intro')}</Muted>
      {q.isLoading ? <ActivityIndicator /> : null}
      {!q.isLoading && !items.length ? <Empty icon="easel-outline" title={t('frames.admin_none')} /> : null}
      {items.map((g) => (
        <Pressable key={g.id} onPress={() => router.push(`/gear/${g.id}`)} accessibilityRole="button">
          <Row style={{ gap: spacing.md }}>
            <Photo uri={g.thumbUrl ?? g.photos[0]} style={{ width: 72, height: 72, borderRadius: radius.sm, backgroundColor: colors.surface }} />
            <View style={{ flex: 1 }}>
              <Text style={font.label} numberOfLines={1}>{g.title}</Text>
              <Muted numberOfLines={1}>{[gearPrice(g), g.sizeText, g.sellerName].filter(Boolean).join(' · ')}</Muted>
            </View>
          </Row>
        </Pressable>
      ))}
    </ScrollView>
  );
}
