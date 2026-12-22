import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge, Button, Card, Empty, ListItem, Muted, Row, Screen, Section } from '../src/components/ui';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';
import { Photo } from '../src/components/Photo';
import { t, tJoin, tOpt } from '../src/i18n';

// Owner (12 Dec 2026): every number opens its list.
const Stat = ({ label, value, href }: { label: string; value: number; href: string }) => (
  <Pressable style={{ flex: 1 }} onPress={() => router.push(href as never)} accessibilityRole="button" accessibilityLabel={`${value} ${label}`}>
    <Card style={{ padding: spacing.md }}>
      <Text style={font.h2}>{value}</Text>
      <Muted>{label}</Muted>
    </Card>
  </Pressable>
);

/** Admin dashboard: approvals, Hidden Gems and stats. Admins are set on the server (public.admins). */
export default function Admin() {
  const store = useStore();
  // Notifications open /admin?tab=reports (or tab=verification): go straight to that screen.
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  useEffect(() => {
    if (tab === 'reports') router.push('/admin-reports');
    if (tab === 'verification') router.push('/admin-verifications');
  }, [tab]);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => {
    setLoading(true);
    setError(undefined);
    store
      .loadAdmin()
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.isAdmin]);
  useEffect(load, [load]);

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  const stats = store.adminStats;
  const hrefOf = (i: (typeof store.reviewQueue)[number]) =>
    i.kind === 'photographer' ? `/photographer/${i.id}?preview=1` : i.kind === 'studio' ? `/studio/${i.id}` : `/place/${i.id}`;

  return (
    <Screen edges={[]}>
      {error ? (
        <Card style={{ marginBottom: spacing.md }}>
          <Text style={[font.label, { color: colors.danger }]}>{t('admin.could_not_load_admin_data')}</Text>
          <Muted>{error}</Muted>
          <Button title={t('admin.try_again')} small variant="secondary" style={{ marginTop: spacing.sm }} onPress={load} />
        </Card>
      ) : null}
      <Row>
        <Stat label={t('admin.published_pages')} value={(stats?.photographers ?? 0) + (stats?.studios ?? 0)} href="/admin-pages" />
        <Stat label={t('admin.free_trials')} value={stats?.trials ?? 0} href="/admin-plans" />
        <Stat label={t('admin.paid')} value={stats?.paid ?? 0} href="/admin-plans" />
      </Row>
      <Row style={{ marginTop: spacing.sm }}>
        <Stat label={t('admin.users')} value={stats?.users ?? 0} href="/admin-users" />
        <Stat label={t('admin.live_places')} value={stats?.places ?? 0} href="/admin-places" />
        <Stat label={t('admin.requests')} value={stats?.requests ?? 0} href="/admin-stats" />
      </Row>

      <ListItem
        icon="people-outline"
        title={t('admin.pages_invites')}
        subtitle={t('admin.pages_invites_text')}
        onPress={() => router.push('/admin-pages')}
      />
      <ListItem icon="stats-chart-outline" title={t('admin_stats.menu')} subtitle={t('admin_stats.menu_text')} onPress={() => router.push('/admin-stats')} />
      <ListItem icon="diamond-outline" title={t('admin_gems.menu')} subtitle={t('admin_gems.menu_text')} onPress={() => router.push('/admin-gems')} />
      <ListItem icon="book-outline" title={t('admin_guide.title')} subtitle={t('admin_guide.menu_text')} onPress={() => router.push('/admin-guide')} />
      <ListItem icon="card-outline" title={t('admin_plans.menu')} subtitle={t('admin_plans.menu_text')} onPress={() => router.push('/admin-plans')} />
      <ListItem icon="sparkles-outline" title={t('admin_featured.menu')} subtitle={t('admin_featured.menu_text')} onPress={() => router.push('/admin-featured')} />
      <ListItem icon="chatbox-ellipses-outline" title={t('admin_feedback.menu')} subtitle={t('admin_feedback.menu_text')} onPress={() => router.push('/admin-feedback')} />
      <ListItem icon="create-outline" title={t('admin_places.menu')} subtitle={t('admin_places.menu_text')} onPress={() => router.push('/admin-places')} />
      <ListItem icon="eye-off-outline" title={t('admin_places.hidden_list')} subtitle={t('admin_places.hidden_menu_text')} onPress={() => router.push({ pathname: '/admin-places', params: { hidden: '1' } })} />
      <ListItem icon="megaphone-outline" title={t('agency.admin_title')} subtitle={t('agency.admin_menu_text')} onPress={() => router.push('/admin-agencies')} />
      <ListItem icon="person-outline" title={t('model.admin_title')} subtitle={t('model.admin_menu_text')} onPress={() => router.push('/admin-models')} />
      <ListItem icon="easel-outline" title={t('frames.admin_title')} subtitle={t('frames.admin_menu_text')} onPress={() => router.push('/admin-frames')} />
      <ListItem icon="camera-outline" title={t('admin_place_photos.title')} subtitle={t('admin_place_photos.menu_text')} onPress={() => router.push('/admin-place-photos')} />
      <ListItem icon="eye-off-outline" title={t('admin_photos.menu')} subtitle={t('admin_photos.menu_text')} onPress={() => router.push('/admin-photos')} />
      <ListItem icon="language-outline" title={t('admin_aliases.menu')} subtitle={t('admin_aliases.menu_text')} onPress={() => router.push('/admin-aliases')} />
      <ListItem icon="flag-outline" title={t('admin_reports.menu')} subtitle={t('admin_reports.menu_text')} onPress={() => router.push('/admin-reports')} />
      <ListItem icon="id-card-outline" title={t('admin_ids.menu')} subtitle={t('admin_ids.menu_text')} onPress={() => router.push('/admin-verifications')} />

      <Section title={t('admin.waiting_for_approval')}>
        {loading ? <Muted>{t('admin.loading')}</Muted> : store.reviewQueue.length === 0 ? <Muted>{t('admin.nothing_to_review')}</Muted> : null}
        {store.reviewQueue.map((p) => (
          <Card key={p.kind + p.id} style={{ marginBottom: spacing.sm }}>
            <Row>
              {p.image ? <Photo uri={p.image} thumb style={{ width: 56, height: 56, borderRadius: radius.md }} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{p.name || t('admin.untitled')}</Text>
                <Muted>{tJoin(p.subtitle.split(" · "))}</Muted>
                <Badge
                  label={p.kind === 'photographer' ? t('admin.photographer_page') : p.kind === 'studio' ? t('admin.studio_page') : t('admin.location_listing')}
                  color={colors.accent}
                />
              </View>
              {!backendEnabled && p.kind !== 'location' ? <Button title={t('admin.open')} small variant="ghost" onPress={() => router.push(hrefOf(p) as never)} /> : null}
            </Row>
            <Row style={{ marginTop: spacing.md }}>
              <Button title={t('admin.reject')} small variant="secondary" style={{ flex: 1 }} onPress={() => store.reject(p.kind, p.id)} />
              <Button title={t('admin.approve')} small style={{ flex: 1 }} onPress={() => store.approve(p.kind, p.id)} />
            </Row>
          </Card>
        ))}
      </Section>

      <Section title={t('admin.hidden_gems')}>
        <Muted style={{ marginBottom: spacing.sm }}>{t('admin.choose_which_places_appear_in')}</Muted>
        {store.places.map((p) => (
          <ListItem
            key={p.id}
            title={p.name}
            subtitle={tOpt(p.region)}
            onPress={() => store.toggleHiddenGem(p.id)}
            right={p.hiddenGem ? <Badge label={t('admin.hidden_gem')} color={colors.goldText} /> : <Muted>{t('admin.add')}</Muted>}
          />
        ))}
      </Section>

    </Screen>
  );
}
