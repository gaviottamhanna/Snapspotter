import { router } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { BillingIssueBanner } from '../../src/components/ProStatusBanner';
import { RequestRow } from '../../src/components/RequestRow';
import { Badge, Button, Card, Chip, Empty, ListItem, Muted, Row, Screen, Section, formatDate } from '../../src/components/ui';
import { MY_PHOTOGRAPHER_ID, MY_STUDIO_ID, ProKind, photoLimit, publishedCount, useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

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
        title="No professional page yet"
        action={
          <View style={{ gap: spacing.sm }}>
            <Button title="Create photographer page" onPress={() => router.replace('/pro/photographer')} />
            <Button title="Create studio page" variant="secondary" onPress={() => router.replace('/pro/studio')} />
          </View>
        }
      />
    );

  const myId = kind === 'photographer' ? MY_PHOTOGRAPHER_ID : MY_STUDIO_ID;
  const received = store.requests.filter((r) => r.direction === 'received' && r.targetId === myId);
  const newCount = received.filter((r) => r.status === 'pending').length;
  const sub = page.subscription;
  const name = kind === 'photographer' ? store.photographer!.displayName : store.studio!.name;

  return (
    <Screen edges={[]}>
      {available.length > 1 ? (
        <Row style={{ marginBottom: spacing.lg }}>
          {available.map((k) => (
            <Chip key={k} label={k === 'photographer' ? 'Photographer' : 'Studio'} selected={k === kind} onPress={() => setKind(k)} />
          ))}
        </Row>
      ) : null}

      <BillingIssueBanner visible={store.billingIssue[kind]} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={font.h2}>{name || 'Untitled page'}</Text>
        <Badge label={page.status.replace('_', ' ')} color={page.status === 'published' ? colors.success : colors.warning} />
      </Row>

      <Row style={{ marginTop: spacing.lg }}>
        <Stat label="New requests" value={newCount} />
        <Stat label="Messages" value={store.conversations.length} />
        <Stat label="Page views" value={page.views} />
      </Row>

      <Card style={{ marginTop: spacing.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Muted>Subscription</Muted>
            <Text style={font.h3}>{sub.plan === 'basic' ? 'Basic' : sub.plan === 'trial' ? 'Free trial' : 'Paid plan'}</Text>
            {sub.plan === 'trial' && sub.trialEnd ? <Muted>Ends {formatDate(sub.trialEnd)}</Muted> : null}
            {sub.trialUsed ? <Muted>Inquiries during free trial: {page.inquiriesDuringTrial}</Muted> : null}
          </View>
          <Button title="Manage" small variant="secondary" onPress={() => router.push({ pathname: '/pro/subscription', params: { kind } })} />
        </Row>
        <Muted style={{ marginTop: spacing.sm }}>
          Photos: {publishedCount(page)} of {photoLimit(page)} published
        </Muted>
      </Card>

      <Section title="Requests">
        {received.length ? received.map((r) => <RequestRow key={r.id} r={r} />) : <Muted>No requests yet. They'll appear here once your page is published.</Muted>}
      </Section>

      <Section title="Tools">
        <ListItem icon="create-outline" title="Edit page" onPress={() => router.push(kind === 'photographer' ? '/pro/photographer' : '/pro/studio')} />
        <ListItem icon="images-outline" title="Manage photos" onPress={() => router.push({ pathname: '/pro/portfolio', params: { kind } })} />
        <ListItem icon="chatbubbles-outline" title="Messages" onPress={() => router.push('/messages')} />
        <ListItem icon="people-outline" title="Find Creators" subtitle="Invite influencers to collaborate" onPress={() => router.push('/pro/creators')} />
      </Section>
    </Screen>
  );
}
