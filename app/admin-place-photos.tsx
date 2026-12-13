import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Text, View } from 'react-native';
import { Button, Card, Chip, Empty, Muted, Row, Screen, formatDate } from '../src/components/ui';
import { t } from '../src/i18n';
import { adminPlacePhotos, reviewPlacePhoto, type PhotoSubmission } from '../src/lib/placePhotos';
import { useStore } from '../src/store/AppStore';
import { font, radius, spacing } from '../src/theme';

type Status = PhotoSubmission['status'];

/** Admin → Place photos from users (owner, 13 Dec 2026): accept (shows with the sender's name) or decline. */
export default function AdminPlacePhotos() {
  const store = useStore();
  const qc = useQueryClient();
  const [status, setStatus] = useState<Status>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const list = useQuery({ queryKey: ['admin-place-photos', status], queryFn: () => adminPlacePhotos(status), enabled: store.isAdmin });
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  const decide = async (s: PhotoSubmission, approve: boolean) => {
    setBusy(s.id);
    try {
      await reviewPlacePhoto(s.id, approve);
      await qc.invalidateQueries({ queryKey: ['admin-place-photos'] });
      if (approve) void store.refresh();
    } catch (e) {
      Alert.alert(t('admin_place_photos.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <Text style={font.h2}>{t('admin_place_photos.title')}</Text>
      <Muted style={{ marginBottom: spacing.md }}>{t('admin_place_photos.intro')}</Muted>
      <Row style={{ gap: spacing.sm, marginBottom: spacing.lg, flexWrap: 'wrap' }}>
        {(['pending', 'approved', 'declined'] as Status[]).map((k) => (
          <Chip key={k} label={t(`admin_place_photos.${k}`)} selected={status === k} onPress={() => setStatus(k)} />
        ))}
      </Row>
      {list.isLoading ? <ActivityIndicator /> : null}
      {list.data && !list.data.length ? <Empty icon="images-outline" title={t('admin_place_photos.none')} /> : null}
      {(list.data ?? []).map((s) => (
        <Card key={s.id} style={{ marginBottom: spacing.lg, padding: 0, overflow: 'hidden' }}>
          <Image source={{ uri: s.url }} style={{ width: '100%', height: 260, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md }} resizeMode="cover" />
          <View style={{ padding: spacing.md, gap: 4 }}>
            <Text style={font.label} onPress={() => router.push(`/place/${s.placeId}`)}>{s.placeName}</Text>
            <Muted>{t('admin_place_photos.credit', { name: s.creditName })}</Muted>
            <Muted>{t('admin_place_photos.sent_by', { name: s.userName || '—', date: formatDate(s.createdAt) })}</Muted>
            {s.note ? <Text style={font.body}>{s.note}</Text> : null}
            {status === 'pending' ? (
              <Row style={{ gap: spacing.sm, marginTop: spacing.sm }}>
                <Button title={t('admin_place_photos.accept')} icon="checkmark" style={{ flex: 1 }} loading={busy === s.id} disabled={!!busy} onPress={() => decide(s, true)} />
                <Button title={t('admin_place_photos.decline')} icon="close" variant="secondary" style={{ flex: 1 }} disabled={!!busy} onPress={() => decide(s, false)} />
              </Row>
            ) : null}
          </View>
        </Card>
      ))}
    </Screen>
  );
}
