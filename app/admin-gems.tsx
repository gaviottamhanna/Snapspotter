import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Text } from 'react-native';
import { Button, Card, Field, Muted, Row, Screen, Section, formatDate, Empty } from '../src/components/ui';
import { t } from '../src/i18n';
import { GEM_POINTS, adminDeleteGem, adminGems, adminReviewGem, type AdminGem } from '../src/lib/gems';
import { MoreMenu, confirmDelete } from '../src/components/MoreMenu';
import { useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

/**
 * Admin → Hidden Gems: approve (the visitor gets 50 points) or refuse with a reason.
 * Owner (18 Dec 2026): an approved gem can become a full place (like Raouche) with "Make it a place".
 */
export default function AdminGems() {
  const store = useStore();
  const qc = useQueryClient();
  const pending = useQuery({ queryKey: ['admin-gems', 'pending'], queryFn: () => adminGems('pending'), enabled: store.isAdmin });
  const approved = useQuery({ queryKey: ['admin-gems', 'approved'], queryFn: () => adminGems('approved'), enabled: store.isAdmin });
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  const review = async (g: AdminGem, approve: boolean) => {
    setBusy(g.id);
    try {
      await adminReviewGem(g.id, approve, reasons[g.id]);
      await qc.invalidateQueries({ queryKey: ['admin-gems'] });
      void qc.invalidateQueries({ queryKey: ['public-gems'] });
      if (approve) {
        Alert.alert(t('admin_gems.approved_title'), t('admin_gems.approved_text'), [
          { text: t('admin_gems.later'), style: 'cancel' },
          { text: t('admin_gems.make_place'), onPress: () => router.push({ pathname: '/admin-gem-place', params: { id: g.id } }) },
        ]);
      }
    } catch (e) {
      Alert.alert(t('admin_featured.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const rows = pending.data ?? [];
  const toPlace = (approved.data ?? []).filter((g) => !g.placeId);
  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.md }}>{t('admin_gems.intro', { points: GEM_POINTS })}</Muted>
      {!rows.length && !pending.isLoading ? <Muted>{t('admin_gems.none')}</Muted> : null}
      {rows.map((g) => (
        <Card key={g.id} style={{ marginBottom: spacing.md, gap: 6 }}>
          <GemInfo g={g} />
          <Field value={reasons[g.id] ?? ''} onChangeText={(v) => setReasons((r) => ({ ...r, [g.id]: v }))} placeholder={t('admin_gems.reason_hint')} maxLength={300} />
          <Row>
            <Button title={t('admin_gems.approve', { points: GEM_POINTS })} small icon="checkmark" disabled={busy === g.id} onPress={() => void review(g, true)} style={{ flex: 1 }} />
            <Button title={t('admin_gems.refuse')} small variant="secondary" icon="close" disabled={busy === g.id} onPress={() => void review(g, false)} style={{ flex: 1 }} />
          </Row>
        </Card>
      ))}

      <Section title={t('admin_gems.to_place_title')}>
        <Muted style={{ marginBottom: spacing.md }}>{t('admin_gems.to_place_intro')}</Muted>
        {!toPlace.length && !approved.isLoading ? <Muted>{t('admin_gems.to_place_none')}</Muted> : null}
        {toPlace.map((g) => (
          <Card key={g.id} style={{ marginBottom: spacing.md, gap: 6 }}>
            <Row style={{ justifyContent: 'flex-end', marginBottom: -spacing.sm }}>
              {/* Owner (22 Dec 2026): remove a gem from Hidden Gems. */}
              <MoreMenu
                title={g.title}
                actions={[{ label: t('admin_gems.remove'), destructive: true, onPress: () => confirmDelete(g.title, () => void adminDeleteGem(g.id).then(() => {
                  void qc.invalidateQueries({ queryKey: ['admin-gems'] });
                  void qc.invalidateQueries({ queryKey: ['public-gems'] });
                }, (e) => Alert.alert(t('more_menu.not_saved'), String(e)))) }]}
              />
            </Row>
            <GemInfo g={g} />
            <Button title={t('admin_gems.make_place')} small icon="location" onPress={() => router.push({ pathname: '/admin-gem-place', params: { id: g.id } })} />
          </Card>
        ))}
      </Section>
    </Screen>
  );
}

function GemInfo({ g }: { g: AdminGem }) {
  const lines: [string, string][] = [
    [t('gems.how_to_get'), g.howToGet],
    [t('gems.best_time'), g.bestTime],
    [t('gems.entry'), g.entry ? (g.entry === 'paid' && g.entryFee ? `${t('gems.entry_paid')} · ${g.entryFee}` : t(`gems.entry_${g.entry}`)) : ''],
    [t('gems.parking'), g.parking ? t(`gems.parking_${g.parking}`) : ''],
    [t('gems.tips'), g.tips],
  ];
  return (
    <>
      <Image source={{ uri: g.photoUrl }} style={{ width: '100%', height: 200, borderRadius: radius.sm, backgroundColor: colors.border }} />
      <Text style={font.h3}>{g.title}</Text>
      <Muted>{[g.region, g.location].filter(Boolean).join(' · ')}</Muted>
      <Text style={[font.body, { color: colors.text }]}>{g.description}</Text>
      {lines.filter(([, v]) => v).map(([k, v]) => (
        <Text key={k} style={[font.small, { color: colors.text }]}>
          <Text style={{ fontWeight: '700' }}>{k}: </Text>
          {v}
        </Text>
      ))}
      {g.coords ? <Muted>{t('admin_gems.has_pin')}</Muted> : null}
      <Muted>{t('admin_gems.by', { name: g.userName || '—', date: formatDate(g.createdAt) })}</Muted>
    </>
  );
}
