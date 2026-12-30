import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Avatar, Chip, Empty, Muted, Row } from '../src/components/ui';
import { t } from '../src/i18n';
import { adminModels, ageOf, type ModelStatus } from '../src/lib/models';
import { useStore } from '../src/store/AppStore';
import { spacing, font } from '../src/theme';

/** Admin → Models (owner, 16 Dec 2026): model pages show right away (owner, 30 Dec); check them here and remove any that break the rules. */
export default function AdminModels() {
  const store = useStore();
  const [status, setStatus] = useState<ModelStatus>('published');
  const q = useQuery({ queryKey: ['admin-models', status], queryFn: () => adminModels(status), enabled: store.isAdmin });
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  const items = q.data ?? [];
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      refreshControl={<RefreshControl refreshing={q.isFetching} onRefresh={() => void q.refetch()} />}>
      <Muted>{t('model.admin_intro')}</Muted>
      <Row style={{ flexWrap: 'wrap' }}>
        {(['published', 'pending', 'declined'] as const).map((s) => (
          <Chip key={s} label={t(`model.status_${s}`)} selected={status === s} onPress={() => setStatus(s)} />
        ))}
      </Row>
      {q.isLoading ? <ActivityIndicator /> : null}
      {!q.isLoading && !items.length ? <Empty icon="person-outline" title={t('model.admin_none')} /> : null}
      {items.map((m) => (
        <Pressable key={m.id} onPress={() => router.push(`/model/${m.id}`)} accessibilityRole="button">
          <Row style={{ gap: spacing.md }}>
            <Avatar uri={m.photoUrl ?? undefined} name={m.name} size={56} />
            <View style={{ flex: 1 }}>
              <Text style={font.label} numberOfLines={1}>{m.name}</Text>
              <Muted numberOfLines={1}>{t(`model.gender_${m.gender}`)} · {t('model.age_n', { age: ageOf(m.birthYear) })}</Muted>
              <Muted numberOfLines={1}>{m.types.map((s) => t(`model.type_${s}`)).join(' · ')}</Muted>
            </View>
          </Row>
        </Pressable>
      ))}
    </ScrollView>
  );
}
