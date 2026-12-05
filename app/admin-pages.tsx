import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, Linking, Share, Text, View } from 'react-native';
import { Badge, Button, Card, Chip, Empty, Muted, Row, Screen, formatDate } from '../src/components/ui';
import { formatWhatsApp } from '../src/lib/contact';
import { inviteLinks, inviteMessage, inviteWhatsAppUrl } from '../src/lib/invite';
import * as remote from '../src/lib/remote';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';
import { t, tOpt } from '../src/i18n';

const STATUSES: remote.ClaimStatus[] = ['unclaimed', 'invited', 'claim_requested', 'claimed', 'verified', 'live'];
const STATUS_COLOR: Record<remote.ClaimStatus, string> = {
  unclaimed: colors.textMuted,
  invited: colors.info,
  claim_requested: colors.warning,
  claimed: colors.goldText,
  verified: colors.primary,
  live: colors.success,
};

/** Admin: every photographer, studio and place page with its claim status, and the invites. */
export default function AdminPages() {
  const store = useStore();
  const [pages, setPages] = useState<remote.AdminPage[]>([]);
  const [filter, setFilter] = useState<remote.ClaimStatus | null>(null);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!backendEnabled || !store.isAdmin) return;
    setLoading(true);
    setError(undefined);
    remote
      .adminPages()
      .then(setPages)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [store.isAdmin]);
  useFocusEffect(load);

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  if (!backendEnabled) return <Empty icon="cloud-offline-outline" title={t('admin_pages.title')} text={t('admin_pages.needs_backend')} />;

  const invite = async (p: remote.AdminPage) => {
    if (!p.code) return;
    if (!p.whatsapp) return Alert.alert(t('admin_pages.send_invite'), t('admin_pages.no_whatsapp'));
    await remote.adminMarkInvited(p.code).catch(() => {});
    await Linking.openURL(inviteWhatsAppUrl(p.whatsapp, p.code, p.kind));
    load();
  };
  const shareLink = async (p: remote.AdminPage) => {
    if (!p.code) return;
    await Share.share({ message: inviteMessage(p.code, p.kind) });
    await remote.adminMarkInvited(p.code).catch(() => {});
    load();
  };
  const decide = async (p: remote.AdminPage, approve: boolean) => {
    if (!p.code) return;
    try {
      await remote.adminDecideClaim(p.code, approve);
      if (approve) Alert.alert(t('admin_pages.approve_claim'), t('admin_pages.claim_approved'));
      load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert(t('admin_pages.approve_claim'), msg.includes('ID_NOT_VERIFIED') ? t('admin_pages.id_not_verified') : msg);
    }
  };

  const shown = filter ? pages.filter((p) => p.status === filter) : pages;
  const count = (s: remote.ClaimStatus) => pages.filter((p) => p.status === s).length;

  return (
    <Screen edges={[]}>
      <Button title={t('admin_pages.create')} icon="add" onPress={() => router.push('/admin-page-new')} />
      <Row style={{ flexWrap: 'wrap', marginTop: spacing.lg }}>
        <Chip label={`${t('admin_pages.all')} · ${pages.length}`} selected={!filter} onPress={() => setFilter(null)} />
        {STATUSES.map((s) => (
          <Chip key={s} label={`${t(`admin_pages.${s}`)} · ${count(s)}`} selected={filter === s} onPress={() => setFilter(s)} />
        ))}
      </Row>

      {error ? (
        <Card style={{ marginTop: spacing.md }}>
          <Text style={[font.label, { color: colors.danger }]}>{t('admin.could_not_load_admin_data')}</Text>
          <Muted>{error}</Muted>
          <Button title={t('admin.try_again')} small variant="secondary" style={{ marginTop: spacing.sm }} onPress={load} />
        </Card>
      ) : null}
      {loading && !pages.length ? <Muted style={{ marginTop: spacing.lg }}>{t('admin.loading')}</Muted> : null}
      {!loading && !shown.length ? <Muted style={{ marginTop: spacing.lg }}>{t('admin_pages.empty')}</Muted> : null}

      <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        {shown.map((p) => (
          <Card key={p.kind + p.id}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{p.name}</Text>
                <Muted>
                  {t(`admin_pages.${p.kind}`)}
                  {p.region ? ` · ${tOpt(p.region)}` : ''}
                  {p.instagram ? ` · @${p.instagram}` : ''}
                </Muted>
                {p.whatsapp ? <Muted style={{ writingDirection: 'ltr' }}>{formatWhatsApp(p.whatsapp)}</Muted> : null}
              </View>
              <Badge label={t(`admin_pages.${p.status}`)} color={STATUS_COLOR[p.status]} />
            </Row>

            {p.code ? (
              <View style={{ marginTop: spacing.sm, gap: 2 }}>
                {p.invitedAt ? <Muted>{t('admin_pages.invited_on', { date: formatDate(p.invitedAt) })}</Muted> : null}
                {p.invitedAt ? <Muted>{p.openCount ? t('admin_pages.opened', { count: p.openCount }) : t('admin_pages.not_opened')}</Muted> : null}
                {p.claimRequestedAt && !p.claimedAt ? <Muted>{t('admin_pages.requested_on', { date: formatDate(p.claimRequestedAt) })}</Muted> : null}
                {p.claimedAt ? <Muted>{t('admin_pages.claimed_on', { date: formatDate(p.claimedAt) })}</Muted> : null}
                {!p.claimedAt ? <Text selectable style={[font.small, { color: colors.textMuted, writingDirection: 'ltr', fontSize: 12 }]}>{inviteLinks(p.code).web}</Text> : null}
              </View>
            ) : null}

            {p.code && (p.status === 'unclaimed' || p.status === 'invited') ? (
              <Row style={{ marginTop: spacing.md }}>
                <Button title={t('admin_pages.share_link')} small variant="secondary" icon="share-outline" style={{ flex: 1 }} onPress={() => shareLink(p)} />
                <Button title={t('admin_pages.send_invite')} small icon="logo-whatsapp" style={{ flex: 1.4 }} disabled={!p.whatsapp} onPress={() => invite(p)} />
              </Row>
            ) : null}
            {p.status === 'claim_requested' ? (
              <Row style={{ marginTop: spacing.md }}>
                <Button title={t('admin_pages.refuse_claim')} small variant="secondary" style={{ flex: 1 }} onPress={() => decide(p, false)} />
                <Button title={t('admin_pages.approve_claim')} small style={{ flex: 1.4 }} onPress={() => decide(p, true)} />
              </Row>
            ) : null}
          </Card>
        ))}
      </View>
    </Screen>
  );
}
