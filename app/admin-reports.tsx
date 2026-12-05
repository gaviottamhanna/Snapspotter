import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { Badge, Button, Card, ChipSelect, Empty, Muted, Row, Screen, formatDate } from '../src/components/ui';
import { isolate, t, tJoin } from '../src/i18n';
import * as remote from '../src/lib/remote';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';

type Filter = 'open' | 'actioned' | 'dismissed' | 'all';
const FILTERS: readonly Filter[] = ['open', 'actioned', 'dismissed', 'all'];
const SUSPEND_DAYS = 7;

/** Where to look at the reported thing, when it has a screen. */
const hrefOf = (r: remote.AdminReport) =>
  r.kind === 'photographer'
    ? `/photographer/${r.targetId}`
    : r.kind === 'studio'
      ? `/studio/${r.targetId}`
      : r.kind === 'creator'
        ? `/creator/${r.targetId}`
        : r.kind === 'place'
          ? `/place/${r.targetId}`
          : null;

const statusColor = (s: remote.AdminReport['accountStatus']) =>
  s === 'banned' ? colors.danger : s === 'suspended' ? colors.danger : s === 'warned' ? colors.goldText : colors.textMuted;

/** Admin → Reports: everything users reported, grouped per item, with the moderation actions. */
export default function AdminReports() {
  const store = useStore();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>('open');
  const [history, setHistory] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const enabled = backendEnabled && store.isAdmin;
  const list = useQuery({ queryKey: ['admin-reports', filter], queryFn: () => remote.adminReports(filter), enabled });
  const hist = useQuery({ queryKey: ['admin-user-reports', history], queryFn: () => remote.adminUserReports(history!), enabled: enabled && !!history });

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  if (!backendEnabled) return <Empty icon="flag-outline" title={t('admin_reports.title')} text={t('admin_reports.demo')} />;

  const act = (r: remote.AdminReport, action: remote.ModerationAction) => {
    const run = async () => {
      setBusy(r.reportId + action);
      try {
        await remote.adminModerate(r.reportId, action, SUSPEND_DAYS);
        await qc.invalidateQueries({ queryKey: ['admin-reports'] });
        if (history) await qc.invalidateQueries({ queryKey: ['admin-user-reports', history] });
        void store.refresh();
      } catch (e) {
        Alert.alert(t('admin_reports.failed'), e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    };
    if (action === 'dismiss' || action === 'hide') return void run();
    Alert.alert(t(`admin_reports.confirm_${action}`, { name: r.userName ?? '', days: SUSPEND_DAYS }), t('admin_reports.confirm_text'), [
      { text: t('safety.cancel'), style: 'cancel' },
      { text: t(`admin_reports.action_${action}`), style: 'destructive', onPress: () => void run() },
    ]);
  };

  const canHide = (r: remote.AdminReport) => ['photographer', 'studio', 'creator', 'place', 'review', 'photo'].includes(r.kind);

  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.sm }}>{t('admin_reports.intro')}</Muted>
      <ChipSelect options={FILTERS} value={filter} onChange={(v: Filter | null) => setFilter(v ?? 'open')} allowNone={false} labelOf={(f) => t(`admin_reports.filter_${f}`)} />
      <View style={{ height: spacing.md }} />
      {list.isLoading ? <ActivityIndicator /> : null}
      {list.error ? (
        <Card>
          <Text style={[font.label, { color: colors.danger }]}>{t('admin.could_not_load_admin_data')}</Text>
          <Button title={t('admin.try_again')} small variant="secondary" style={{ marginTop: spacing.sm }} onPress={() => void list.refetch()} />
        </Card>
      ) : null}
      {list.data && !list.data.length ? <Empty icon="checkmark-done-outline" title={t('admin_reports.none')} /> : null}
      {list.data?.map((r) => {
        const href = hrefOf(r);
        return (
          <Card key={r.kind + r.targetId} style={{ marginBottom: spacing.md, gap: 6 }}>
            <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
              <Badge label={t(`admin_reports.kind_${r.kind}`)} color={colors.accent} />
              <Badge label={t('admin_reports.count', { count: r.count })} color={r.count >= 3 ? colors.danger : colors.goldText} />
              {r.hidden ? <Badge label={t('admin_reports.hidden')} color={colors.textMuted} /> : null}
              {r.status !== 'open' ? <Badge label={t(`admin_reports.action_${r.action ?? 'dismiss'}`)} color={colors.info} /> : null}
            </Row>
            <Text style={font.h3} numberOfLines={3}>
              {r.label ? (r.kind === 'message' || r.kind === 'review' ? `“${r.label}”` : r.label) : t('admin_reports.deleted')}
            </Text>
            <Muted>{tJoin(r.reasons.map((x) => t(`safety.reason_${x}`)))}</Muted>
            {r.notes.map((n, i) => (
              <Text key={i} style={[font.small, { color: colors.text, fontStyle: 'italic' }]}>
                {`— ${n}`}
              </Text>
            ))}
            <Muted>{t('admin_reports.dates', { first: formatDate(r.firstAt), last: formatDate(r.lastAt) })}</Muted>
            {r.userId ? (
              <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
                <Text style={font.label}>{t('admin_reports.person', { name: r.userName || '—' })}</Text>
                <Text style={[font.small, { color: statusColor(r.accountStatus) }]}>
                  {t(`admin_reports.status_${r.accountStatus ?? 'active'}`, {
                    date: r.suspendedUntil ? formatDate(r.suspendedUntil) : '',
                  })}
                </Text>
                <Button
                  small
                  variant="ghost"
                  title={t('admin_reports.history', { count: r.userReportCount })}
                  onPress={() => setHistory(history === r.userId ? null : r.userId)}
                />
              </Row>
            ) : (
              <Muted>{t('admin_reports.no_person')}</Muted>
            )}
            {history && history === r.userId ? (
              <View style={{ backgroundColor: colors.surface, borderRadius: 10, padding: spacing.sm, gap: 4 }}>
                {hist.isLoading ? <ActivityIndicator /> : null}
                {hist.data?.map((h) => (
                  <Text key={h.reportId} style={font.small}>
                    {`${isolate(formatDate(h.createdAt))} · ${t(`admin_reports.kind_${h.kind}`)} · ${t(`safety.reason_${h.reason}`)} · ${t(`admin_reports.filter_${h.status}`)}`}
                    {h.note ? `\n   ${h.note}` : ''}
                  </Text>
                ))}
              </View>
            ) : null}
            {href ? <Button small variant="secondary" icon="open-outline" title={t('admin.open')} onPress={() => router.push(href as never)} /> : null}
            {r.status === 'open' ? (
              <>
                <Row style={{ gap: spacing.sm, marginTop: spacing.xs }}>
                  <Button small variant="secondary" style={{ flex: 1 }} title={t('admin_reports.action_dismiss')} loading={busy === r.reportId + 'dismiss'} onPress={() => act(r, 'dismiss')} />
                  {canHide(r) ? (
                    <Button small variant="secondary" style={{ flex: 1 }} title={t('admin_reports.action_hide')} loading={busy === r.reportId + 'hide'} onPress={() => act(r, 'hide')} />
                  ) : null}
                </Row>
                {r.userId ? (
                  <Row style={{ gap: spacing.sm }}>
                    <Button small variant="secondary" style={{ flex: 1 }} title={t('admin_reports.action_warn')} loading={busy === r.reportId + 'warn'} onPress={() => act(r, 'warn')} />
                    <Button small variant="danger" style={{ flex: 1 }} title={t('admin_reports.action_suspend')} loading={busy === r.reportId + 'suspend'} onPress={() => act(r, 'suspend')} />
                    <Button small variant="danger" style={{ flex: 1 }} title={t('admin_reports.action_ban')} loading={busy === r.reportId + 'ban'} onPress={() => act(r, 'ban')} />
                  </Row>
                ) : null}
              </>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
