import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Text, View } from 'react-native';
import { Badge, Button, Card, Empty, Field, Muted, Row, Screen, formatDate } from '../src/components/ui';
import { t, tJoin, tOpt } from '../src/i18n';
import * as remote from '../src/lib/remote';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

const REASONS = ['blurry', 'mismatch', 'expired', 'not_id'] as const;
const SIDES = ['front', 'back', 'selfie'] as const;

/** Admin → ID checks: look at the 3 photos, approve, or reject with a reason. The photos are deleted after the decision. */
export default function AdminVerifications() {
  const store = useStore();
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);

  const list = useQuery({ queryKey: ['admin-verifications', store.verification.status], queryFn: store.adminVerifications, enabled: store.isAdmin });
  const paths = (list.data ?? []).flatMap((v) => SIDES.map((s) => v.files[s]).filter((p): p is string => !!p));
  const links = useQuery({
    queryKey: ['id-links', paths.join(',')],
    queryFn: () => remote.idDocumentLinks(paths),
    enabled: backendEnabled && paths.length > 0,
    staleTime: 8 * 60_000, // links last 10 minutes
  });
  const uriOf = (p: string | null) => (!p ? null : backendEnabled ? links.data?.[p] ?? null : p);

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  const decide = async (v: remote.AdminVerification, approve: boolean) => {
    setBusy(v.userId);
    const res = await store.decideVerification(v.userId, approve, approve ? undefined : reason);
    setBusy(null);
    if (!res.ok) return Alert.alert(t('admin_reports.failed'), res.error);
    setRejecting(null);
    setReason('');
    await qc.invalidateQueries({ queryKey: ['admin-verifications'] });
  };

  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.md }}>{t('admin_ids.intro')}</Muted>
      {list.isLoading ? <ActivityIndicator /> : null}
      {list.error ? <Muted>{String((list.error as Error).message)}</Muted> : null}
      {list.data && !list.data.length ? <Empty icon="checkmark-done-outline" title={t('admin_ids.none')} /> : null}
      {list.data?.map((v) => (
        <Card key={v.userId} style={{ marginBottom: spacing.md, gap: spacing.sm }}>
          <Text style={font.h3}>{v.name || v.email}</Text>
          <Muted>{v.email}</Muted>
          <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
            {v.roles.filter((r) => r !== 'explorer').map((r) => (
              <Badge key={r} label={tOpt(r)} color={colors.accent} />
            ))}
          </Row>
          {v.pages.length ? <Muted>{t('admin_ids.pages', { pages: tJoin(v.pages) })}</Muted> : null}
          {v.submittedAt ? <Muted>{t('admin_ids.sent', { date: formatDate(v.submittedAt) })}</Muted> : null}
          <Row style={{ gap: spacing.sm }}>
            {SIDES.map((s) => {
              const uri = uriOf(v.files[s]);
              return (
                <Pressable key={s} style={{ flex: 1, gap: 4 }} onPress={() => uri && setZoom(zoom === uri ? null : uri)}>
                  {uri ? (
                    <Image source={{ uri }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.sm, backgroundColor: colors.surface }} />
                  ) : (
                    <View style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
                      {links.isLoading ? <ActivityIndicator /> : <Muted>—</Muted>}
                    </View>
                  )}
                  <Muted style={{ textAlign: 'center' }}>{t(`verify_id.${s}`)}</Muted>
                </Pressable>
              );
            })}
          </Row>
          {zoom && SIDES.some((s) => uriOf(v.files[s]) === zoom) ? (
            <Pressable onPress={() => setZoom(null)}>
              <Image source={{ uri: zoom }} resizeMode="contain" style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.sm, backgroundColor: colors.text }} />
            </Pressable>
          ) : null}
          <Muted>{t('admin_ids.check')}</Muted>
          {rejecting === v.userId ? (
            <View style={{ gap: spacing.sm }}>
              <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
                {REASONS.map((r) => (
                  <Button key={r} small variant="secondary" title={t(`admin_ids.reason_${r}`)} onPress={() => setReason(t(`admin_ids.reason_${r}`))} />
                ))}
              </Row>
              <Field label={t('admin_ids.reason_label')} value={reason} onChangeText={setReason} multiline />
              <Row style={{ gap: spacing.sm }}>
                <Button small variant="ghost" style={{ flex: 1 }} title={t('safety.cancel')} onPress={() => setRejecting(null)} />
                <Button small variant="danger" style={{ flex: 1 }} title={t('admin_ids.reject')} disabled={!reason.trim()} loading={busy === v.userId} onPress={() => void decide(v, false)} />
              </Row>
            </View>
          ) : (
            <Row style={{ gap: spacing.sm }}>
              <Button small variant="secondary" style={{ flex: 1 }} title={t('admin_ids.reject')} onPress={() => { setRejecting(v.userId); setReason(''); }} />
              <Button small style={{ flex: 1 }} icon="shield-checkmark-outline" title={t('admin_ids.approve')} loading={busy === v.userId} onPress={() => void decide(v, true)} />
            </Row>
          )}
        </Card>
      ))}
    </Screen>
  );
}
