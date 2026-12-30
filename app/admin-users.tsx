import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, Text, View } from 'react-native';
import { Badge, Card, ChipSelect, Empty, Field, Muted, Row, formatDate } from '../src/components/ui';
import * as remote from '../src/lib/remote';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';
import { t } from '../src/i18n';

const ROLES = ['explorer', 'photographer', 'studio', 'creator', 'location_owner', 'agency', 'model'] as const;
type Role = (typeof ROLES)[number];
const roleLabel = (r: string) => (ROLES.includes(r as Role) ? t(`admin_users.role_${r}`) : r);
const openPage = (p: { kind: string; id: string }) => router.push(`/${p.kind}/${p.id}` as never);
const PLAN_LABEL = (plan: string | null, tier: string | null) =>
  plan === 'paid' ? (tier ? tier[0].toUpperCase() + tier.slice(1) : 'Paid') : plan === 'trial' ? t('admin_users.trial') : t('admin_users.free');

/** Admin → Statistics → Users: every account with its details (owner, 12 Dec 2026). */
export default function AdminUsers() {
  const store = useStore();
  const [users, setUsers] = useState<remote.AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<Role | null>(null);

  const load = useCallback(() => {
    if (!backendEnabled || !store.isAdmin) return;
    setLoading(true);
    setError(undefined);
    remote
      .adminUsers()
      .then(setUsers)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [store.isAdmin]);
  useFocusEffect(load);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!role || u.roles.includes(role)) &&
        (!q || [u.fullName, u.email, u.phone, ...u.pages.map((p) => p.name)].some((x) => x?.toLowerCase().includes(q))),
    );
  }, [users, query, role]);

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  return (
    <FlatList
      data={shown}
      keyExtractor={(u) => u.id}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      style={{ backgroundColor: colors.background }}
      ListHeaderComponent={
        <View style={{ gap: spacing.sm }}>
          <Field placeholder={t('admin_users.search')} value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} />
          <ChipSelect options={ROLES} value={role} onChange={setRole} labelOf={roleLabel} />
          <Muted>{t('admin_users.count', { count: shown.length })}</Muted>
          {loading ? <ActivityIndicator /> : null}
          {error ? <Empty icon="alert-circle-outline" title={t('admin.could_not_load_admin_data')} text={error} /> : null}
        </View>
      }
      ListEmptyComponent={!loading && !error ? <Empty icon="people-outline" title={t('admin_users.none')} /> : undefined}
      renderItem={({ item: u }) => (
        // Owner (30 Dec 2026): tap an account to see its page.
        <Pressable disabled={!u.pages.length} onPress={() => u.pages[0] && openPage(u.pages[0])} accessibilityRole="button">
        <Card style={{ padding: spacing.md, gap: 6 }}>
          <Row style={{ justifyContent: 'space-between', gap: spacing.sm }}>
            <Text style={[font.h3, { flex: 1 }]} numberOfLines={1} selectable>
              {u.fullName || t('admin_users.no_name')}
            </Text>
            {u.idVerified ? <Badge label={t('admin_users.id_verified')} color={colors.success} /> : null}
            {u.accountStatus && u.accountStatus !== 'active' ? <Badge label={u.accountStatus} color={colors.danger} /> : null}
          </Row>
          <Row style={{ flexWrap: 'wrap', gap: 6 }}>
            {u.roles.map((r) => (
              <Badge key={r} label={roleLabel(r)} color={colors.accent} />
            ))}
          </Row>
          {u.email ? (
            <Pressable onPress={() => Linking.openURL(`mailto:${u.email}`)}>
              <Text style={[font.body, { color: colors.primaryDark }]} selectable>
                ✉️ {u.email}
              </Text>
            </Pressable>
          ) : null}
          {u.phone ? (
            <Pressable onPress={() => Linking.openURL(`https://wa.me/${u.phone!.replace(/\D/g, '')}`)}>
              <Text style={[font.body, { color: colors.primaryDark }]} selectable>
                📱 {u.phone}
              </Text>
            </Pressable>
          ) : null}
          <Muted>
            {t('admin_users.joined', { date: formatDate(new Date(u.createdAt).getTime()) })}
            {' · '}
            {u.lastSignInAt ? t('admin_users.last_seen', { date: formatDate(new Date(u.lastSignInAt).getTime()) }) : t('admin_users.never_signed_in')}
          </Muted>
          {u.pages.map((p) => (
            <Pressable key={`${p.kind}:${p.id}`} onPress={() => openPage(p)}>
              <Text style={[font.label, { color: colors.primaryDark }]} numberOfLines={1}>
                {t(`admin_users.page_${p.kind}`)}: {p.name || t('admin_users.no_name')}
                {['photographer', 'studio', 'place'].includes(p.kind) ? ` · ${PLAN_LABEL(p.plan, p.tier)}` : ''} ›
              </Text>
            </Pressable>
          ))}
        </Card>
        </Pressable>
      )}
    />
  );
}
