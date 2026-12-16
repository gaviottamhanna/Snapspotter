import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Alert, Image, Text } from 'react-native';
import { Button, Card, Empty, Field, Muted, Row, Screen, formatDate } from '../src/components/ui';
import { t } from '../src/i18n';
import { GEM_POINTS, adminGems, adminReviewGem } from '../src/lib/gems';
import { useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

/** Admin → Hidden Gems: approve (the visitor gets 50 points) or refuse with a reason. */
export default function AdminGems() {
  const store = useStore();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['admin-gems'], queryFn: adminGems, enabled: store.isAdmin });
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  const review = async (id: string, approve: boolean) => {
    setBusy(id);
    try {
      await adminReviewGem(id, approve, reasons[id]);
      await qc.invalidateQueries({ queryKey: ['admin-gems'] });
      void qc.invalidateQueries({ queryKey: ['public-gems'] });
    } catch (e) {
      Alert.alert(t('admin_featured.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const rows = list.data ?? [];
  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.md }}>{t('admin_gems.intro', { points: GEM_POINTS })}</Muted>
      {!rows.length && !list.isLoading ? <Muted>{t('admin_gems.none')}</Muted> : null}
      {rows.map((g) => (
        <Card key={g.id} style={{ marginBottom: spacing.md, gap: 6 }}>
          <Image source={{ uri: g.photoUrl }} style={{ width: '100%', height: 200, borderRadius: radius.sm, backgroundColor: colors.border }} />
          <Text style={font.h3}>{g.title}</Text>
          <Muted>{[g.region, g.location].filter(Boolean).join(' · ')}</Muted>
          <Text style={[font.body, { color: colors.text }]}>{g.description}</Text>
          <Muted>{t('admin_gems.by', { name: g.userName || '—', date: formatDate(g.createdAt) })}</Muted>
          <Field value={reasons[g.id] ?? ''} onChangeText={(v) => setReasons((r) => ({ ...r, [g.id]: v }))} placeholder={t('admin_gems.reason_hint')} maxLength={300} />
          <Row>
            <Button title={t('admin_gems.approve', { points: GEM_POINTS })} small icon="checkmark" disabled={busy === g.id} onPress={() => void review(g.id, true)} style={{ flex: 1 }} />
            <Button title={t('admin_gems.refuse')} small variant="secondary" icon="close" disabled={busy === g.id} onPress={() => void review(g.id, false)} style={{ flex: 1 }} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
