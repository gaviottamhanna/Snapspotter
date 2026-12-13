import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Avatar, Chip, Empty, Muted, Row } from '../src/components/ui';
import { t } from '../src/i18n';
import { adminAgencies, type AgencyStatus } from '../src/lib/agencies';
import { useStore } from '../src/store/AppStore';
import { spacing, font } from '../src/theme';

/** Admin → Agencies (owner, 13 Dec 2026): new agency pages wait here; tap one to approve or decline. */
export default function AdminAgencies() {
  const store = useStore();
  const [status, setStatus] = useState<AgencyStatus>('pending');
  const q = useQuery({ queryKey: ['admin-agencies', status], queryFn: () => adminAgencies(status), enabled: store.isAdmin });
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  const items = q.data ?? [];
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      refreshControl={<RefreshControl refreshing={q.isFetching} onRefresh={() => void q.refetch()} />}>
      <Muted>{t('agency.admin_intro')}</Muted>
      <Row style={{ flexWrap: 'wrap' }}>
        {(['pending', 'published', 'declined'] as const).map((s) => (
          <Chip key={s} label={t(`agency.status_${s}`)} selected={status === s} onPress={() => setStatus(s)} />
        ))}
      </Row>
      {q.isLoading ? <ActivityIndicator /> : null}
      {!q.isLoading && !items.length ? <Empty icon="megaphone-outline" title={t('agency.admin_none')} /> : null}
      {items.map((a) => (
        <Pressable key={a.id} onPress={() => router.push(`/agency/${a.id}`)} accessibilityRole="button">
          <Row style={{ gap: spacing.md }}>
            <Avatar uri={a.logoUrl ?? undefined} name={a.name} size={56} />
            <View style={{ flex: 1 }}>
              <Text style={font.label} numberOfLines={1}>{a.name}</Text>
              <Muted numberOfLines={1}>{a.services.map((s) => t(`agency.svc_${s}`)).join(' · ')}</Muted>
              <Muted>{t('agency.packages_count', { count: a.packages.length })}</Muted>
            </View>
          </Row>
        </Pressable>
      ))}
    </ScrollView>
  );
}
