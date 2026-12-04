import { router } from 'expo-router';
import React from 'react';
import { Image, Text, View } from 'react-native';
import { Badge, Button, Card, Empty, ListItem, Muted, Row, Screen, Section } from '../src/components/ui';
import { MY_PHOTOGRAPHER_ID, MY_STUDIO_ID, useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

const Stat = ({ label, value }: { label: string; value: number }) => (
  <Card style={{ flex: 1, padding: spacing.md }}>
    <Text style={font.h2}>{value}</Text>
    <Muted>{label}</Muted>
  </Card>
);

/**
 * Admin dashboard. In this version it acts on data stored on this device.
 * Once the backend is connected it will list submissions from all users.
 */
export default function Admin() {
  const store = useStore();
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title="Admins only" />;

  const pendingPros = [
    store.photographer?.status === 'under_review' && { kind: 'photographer' as const, name: store.photographer.displayName, href: `/photographer/${MY_PHOTOGRAPHER_ID}` },
    store.studio?.status === 'under_review' && { kind: 'studio' as const, name: store.studio.name, href: `/studio/${MY_STUDIO_ID}` },
  ].filter(Boolean) as { kind: 'photographer' | 'studio'; name: string; href: string }[];
  const pendingLocations = store.myLocations.filter((l) => l.status === 'under_review');

  const publishedPages = store.photographers.length + store.studios.length;
  const trials = [store.photographer, store.studio].filter((p) => p?.subscription.trialUsed).length;
  const inquiries = store.requests.filter((r) => r.direction === 'received').length + store.requests.filter((r) => r.direction === 'sent').length;

  return (
    <Screen edges={[]}>
      <Row>
        <Stat label="Published pages" value={publishedPages} />
        <Stat label="Free trials" value={trials} />
        <Stat label="Inquiries" value={inquiries} />
      </Row>

      <Section title="Waiting for approval">
        {pendingPros.length === 0 && pendingLocations.length === 0 ? <Muted>Nothing to review.</Muted> : null}
        {pendingPros.map((p) => (
          <Card key={p.kind} style={{ marginBottom: spacing.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View>
                <Text style={font.h3}>{p.name || 'Untitled'}</Text>
                <Badge label={p.kind === 'photographer' ? 'Photographer page' : 'Studio page'} color={colors.accent} />
              </View>
              <Button title="Open" small variant="ghost" onPress={() => router.push(p.href as never)} />
            </Row>
            <Row style={{ marginTop: spacing.md }}>
              <Button title="Reject" small variant="secondary" style={{ flex: 1 }} onPress={() => store.reject(p.kind)} />
              <Button title="Approve" small style={{ flex: 1 }} onPress={() => store.approve(p.kind)} />
            </Row>
          </Card>
        ))}
        {pendingLocations.map((l) => (
          <Card key={l.id} style={{ marginBottom: spacing.sm }}>
            <Row>
              <Image source={{ uri: l.images[0] }} style={{ width: 56, height: 56, borderRadius: radius.md }} />
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{l.name}</Text>
                <Muted>
                  {l.region} · {l.type} · Location listing
                </Muted>
              </View>
            </Row>
            <Row style={{ marginTop: spacing.md }}>
              <Button title="Reject" small variant="secondary" style={{ flex: 1 }} onPress={() => store.reject('location', l.id)} />
              <Button title="Approve" small style={{ flex: 1 }} onPress={() => store.approve('location', l.id)} />
            </Row>
          </Card>
        ))}
      </Section>

      <Section title="Hidden Gems">
        <Muted style={{ marginBottom: spacing.sm }}>Choose which places appear in the Hidden Gems section on Explore.</Muted>
        {store.places.map((p) => (
          <ListItem
            key={p.id}
            title={p.name}
            subtitle={p.region}
            onPress={() => store.toggleHiddenGem(p.id)}
            right={p.hiddenGem ? <Badge label="Hidden Gem" color={colors.goldText} /> : <Muted>Add</Muted>}
          />
        ))}
      </Section>

      <Section title="Reports & categories">
        <Muted>No reports yet. Reports and category editing will be available once the backend is connected.</Muted>
      </Section>
    </Screen>
  );
}
