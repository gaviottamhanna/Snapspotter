import { router } from 'expo-router';
import React, { useState } from 'react';
import { Share, Text, View } from 'react-native';
import { profileLink } from '../../src/lib/shootDetails';
import { BillingIssueBanner } from '../../src/components/ProStatusBanner';
import { RequestRow } from '../../src/components/RequestRow';
import { Badge, Button, PremiumTick, Card, Chip, Empty, ListItem, Muted, Row, Screen, Section, Toggle, formatDate } from '../../src/components/ui';
import { MY_PHOTOGRAPHER_ID, MY_STUDIO_ID, ProKind, photoLimit, publishedCount, useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';
import { t } from '../../src/i18n';

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <Card style={{ flex: 1, padding: spacing.md }}>
    <Text style={font.h2}>{value}</Text>
    <Muted>{label}</Muted>
  </Card>
);

export default function ProDashboard() {
  const store = useStore();
  const available: ProKind[] = [store.photographer && 'photographer', store.studio && 'studio'].filter(Boolean) as ProKind[];
  const [kind, setKind] = useState<ProKind | undefined>(available[0]);
  const page = kind === 'photographer' ? store.photographer : kind === 'studio' ? store.studio : null;

  if (!kind || !page)
    return (
      <Empty
        icon="speedometer-outline"
        title={t('pro_dashboard.no_professional_page_yet')}
        action={
          <View style={{ gap: spacing.sm }}>
            <Button title={t('pro_dashboard.create_photographer_page')} onPress={() => router.replace('/pro/photographer')} />
            <Button title={t('pro_dashboard.create_studio_page')} variant="secondary" onPress={() => router.replace('/pro/studio')} />
          </View>
        }
      />
    );

  const myId = kind === 'photographer' ? MY_PHOTOGRAPHER_ID : MY_STUDIO_ID;
  const received = store.requests.filter((r) => r.direction === 'received' && r.targetId === myId);
  const newCount = received.filter((r) => r.createdAt > Date.now() - 30 * 86_400_000).length;
  const sub = page.subscription;
  const name = kind === 'photographer' ? store.photographer!.displayName : store.studio!.name;

  return (
    <Screen edges={[]}>
      {available.length > 1 ? (
        <Row style={{ marginBottom: spacing.lg }}>
          {available.map((k) => (
            <Chip key={k} label={k === 'photographer' ? t('pro_dashboard.photographer') : t('pro_dashboard.studio')} selected={k === kind} onPress={() => setKind(k)} />
          ))}
        </Row>
      ) : null}

      <BillingIssueBanner visible={store.billingIssue[kind]} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ gap: 6, flexShrink: 1 }}>
          <Text style={font.h2}>{name || t('pro_dashboard.untitled_page')}</Text>
          {sub.plan === 'paid' && (sub.tier === 'premium' || sub.tier === 'house') ? <PremiumTick /> : null}
        </Row>
        <Badge label={page.status.replace('_', ' ')} color={page.status === 'published' ? colors.success : colors.warning} />
      </Row>

      <Row style={{ marginTop: spacing.lg }}>
        <Stat label={t('pro_dashboard.new_requests')} value={newCount} />
        <Stat label={t('pro_dashboard.messages')} value={store.conversations.length} />
        <Stat label={t('pro_dashboard.page_views')} value={page.views} />
      </Row>

      <Card style={{ marginTop: spacing.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Muted>{t('pro_dashboard.subscription')}</Muted>
            <Text style={font.h3}>{sub.plan === 'basic' ? t('pro_dashboard.basic') : sub.plan === 'trial' ? t('pro_dashboard.free_trial') : t('pro_dashboard.paid_plan')}</Text>
            {sub.plan === 'trial' && sub.trialEnd ? <Muted>{t('pro_dashboard.ends')}{' '}{formatDate(sub.trialEnd)}</Muted> : null}
            {sub.trialUsed ? <Muted>{t('pro_dashboard.inquiries_during_free_trial')}{' '}{page.inquiriesDuringTrial}</Muted> : null}
          </View>
          <Button title={t('pro_dashboard.manage')} small variant="secondary" onPress={() => router.push({ pathname: '/pro/subscription', params: { kind } })} />
        </Row>
        {sub.plan !== 'basic' ? (
          <Toggle
            label={t('pro_dashboard.featured_on')}
            hint={t('pro_dashboard.featured_hint')}
            value={page.featured ?? true}
            onChange={(on) => store.setFeatured(kind, on)}
          />
        ) : null}
        <Muted style={{ marginTop: spacing.sm }}>
          {t('pro_dashboard.photos_published', { published: publishedCount(page), limit: photoLimit(page, kind) })}
        </Muted>
      </Card>

      {page.status === 'published' && page.slug ? (
        // Public web page (Section 9): for the Instagram bio; opens the app for people who have it.
        <Card style={{ marginTop: spacing.md, gap: spacing.xs }}>
          <Muted>{t('pro_dashboard.public_link')}</Muted>
          <Text style={[font.label, { color: colors.primary }]} selectable>
            {profileLink(kind, '', page.slug).replace('https://', '')}
          </Text>
          <Muted>{t('pro_dashboard.public_link_hint')}</Muted>
          <Button small variant="secondary" icon="share-outline" title={t('pro_dashboard.share_link')} onPress={() => Share.share({ message: profileLink(kind, '', page.slug) })} />
        </Card>
      ) : null}

      <Section title={t('pro_dashboard.requests')}>
        {received.length ? received.map((r) => <RequestRow key={r.id} r={r} />) : <Muted>{t('pro_dashboard.no_requests_yet_they_ll')}</Muted>}
      </Section>

      <Section title={t('pro_dashboard.tools')}>
        <ListItem icon="create-outline" title={t('pro_dashboard.edit_page')} onPress={() => router.push(kind === 'photographer' ? '/pro/photographer' : '/pro/studio')} />
        <ListItem icon="stats-chart-outline" title={t('pro_dashboard.statistics')} subtitle={t('pro_dashboard.statistics_sub')} onPress={() => router.push({ pathname: '/pro/stats', params: { kind } })} />
        <ListItem icon="images-outline" title={t('pro_dashboard.manage_photos')} onPress={() => router.push({ pathname: '/pro/portfolio', params: { kind } })} />
        <ListItem icon="chatbubbles-outline" title={t('pro_dashboard.messages')} onPress={() => router.push('/messages')} />
        <ListItem icon="people-outline" title={t('pro_dashboard.find_creators')} subtitle={t('pro_dashboard.invite_influencers_to_collaborate')} onPress={() => router.push('/pro/creators')} />
      </Section>
    </Screen>
  );
}
