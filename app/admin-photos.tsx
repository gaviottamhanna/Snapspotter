import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { Photo } from '../src/components/Photo';
import { Badge, Button, Card, Empty, Muted, Row, Screen, Toggle, formatDate } from '../src/components/ui';
import { t, tOpt } from '../src/i18n';
import type { QueuedPhoto } from '../src/lib/remote';
import { useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

const SHOWN = ['adult', 'violence', 'racy'] as const;

/** Admin → Photo checks: the automatic nudity / violence check, and photos it flagged (or could not check). */
export default function AdminPhotos() {
  const store = useStore();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const on = useQuery({ queryKey: ['photo-moderation'], queryFn: () => store.photoModerationOn(), enabled: store.isAdmin });
  const queue = useQuery({ queryKey: ['admin-photo-queue'], queryFn: () => store.adminPhotoQueue(), enabled: store.isAdmin });
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  const decide = async (p: QueuedPhoto, approve: boolean) => {
    setBusy(p.id + approve);
    try {
      await store.adminDecidePhoto(p.table, p.id, approve);
      await qc.invalidateQueries({ queryKey: ['admin-photo-queue'] });
    } catch (e) {
      Alert.alert(t('admin_photos.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  const open = (p: QueuedPhoto) => router.push(p.pageKind === 'place' ? `/place/${p.pageId}` : `/${p.pageKind}/${p.pageId}`);

  return (
    <Screen>
      <Card style={{ gap: spacing.xs }}>
        <Toggle
          label={t('admin_photos.switch')}
          value={!!on.data}
          onChange={async (v) => {
            await store.setPhotoModeration(v);
            await qc.invalidateQueries({ queryKey: ['photo-moderation'] });
          }}
        />
        <Muted>{on.data ? t('admin_photos.on_text') : t('admin_photos.off_text')}</Muted>
      </Card>

      <Text style={[font.h3, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>{t('admin_photos.queue')}</Text>
      {queue.isLoading ? <ActivityIndicator /> : null}
      {queue.data && !queue.data.length ? <Empty icon="checkmark-done-outline" title={t('admin_photos.empty')} /> : null}
      {queue.data?.map((p) => (
        <Card key={p.table + p.id} style={{ marginBottom: spacing.md, gap: spacing.sm }}>
          <Row style={{ gap: spacing.md, alignItems: 'flex-start' }}>
            {/* Flagged photos are blurred until the admin chooses to look. */}
            <Photo uri={p.thumbUrl ?? p.url} style={{ width: 96, height: 120, borderRadius: radius.sm }} blur={p.moderation === 'flagged' ? 25 : 0} />
            <View style={{ flex: 1, gap: 4 }}>
              <Badge label={p.moderation === 'flagged' ? t('admin_photos.flagged') : t('admin_photos.not_checked')} color={p.moderation === 'flagged' ? colors.danger : colors.goldText} />
              <Text style={font.h3}>{p.pageName ?? p.pageId}</Text>
              <Muted>{`${tOpt(p.pageKind === 'place' ? 'Places' : p.pageKind === 'studio' ? 'Studios' : 'Photographers')} · ${formatDate(p.createdAt)}`}</Muted>
              {p.labels ? (
                <Muted>{SHOWN.filter((k) => p.labels?.[k]).map((k) => `${t(`admin_photos.${k}`)}: ${t(`admin_photos.l_${p.labels![k]}`)}`).join(' · ')}</Muted>
              ) : null}
            </View>
          </Row>
          <Button small variant="secondary" icon="open-outline" title={t('admin.open')} onPress={() => open(p)} />
          <Row style={{ gap: spacing.sm }}>
            <Button small style={{ flex: 1 }} title={t('admin_photos.approve')} loading={busy === p.id + true} onPress={() => decide(p, true)} />
            <Button
              small
              variant="secondary"
              style={{ flex: 1 }}
              title={t('admin_photos.remove')}
              loading={busy === p.id + false}
              onPress={() =>
                Alert.alert(t('admin_photos.remove_q'), t('admin_photos.remove_text'), [
                  { text: t('safety.cancel'), style: 'cancel' },
                  { text: t('admin_photos.remove'), style: 'destructive', onPress: () => void decide(p, false) },
                ])
              }
            />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
