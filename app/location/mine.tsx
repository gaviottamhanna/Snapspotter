import { router } from 'expo-router';
import React from 'react';
import { Image, Text, View } from 'react-native';
import { RequestRow } from '../../src/components/RequestRow';
import { Badge, Button, Card, Empty, Muted, Row, Screen, Section, formatPrice } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import type { ListingStatus } from '../../src/types';

const STATUS: Record<ListingStatus, { label: string; color: string }> = {
  draft: { label: 'Draft', color: colors.textMuted },
  under_review: { label: 'Under review', color: colors.warning },
  live: { label: 'Live', color: colors.success },
  paused: { label: 'Paused', color: colors.info },
};

export default function MyLocations() {
  const store = useStore();
  const mine = store.myLocations;
  const ids = new Set(mine.map((l) => l.id));
  const requests = store.requests.filter((r) => r.kind === 'location' && ids.has(r.targetId) && r.direction === 'received');

  return (
    <Screen edges={[]}>
      <Button title="Add a location" icon="add" onPress={() => router.push('/location/new')} />
      {mine.length === 0 ? (
        <Empty icon="home-outline" title="No locations yet" text="List your house, apartment, villa or yacht for photo shoots." />
      ) : (
        <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
          {mine.map((l) => (
            <Card key={l.id}>
              <Row>
                <Image source={{ uri: l.images[0] }} style={{ width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.surface }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={font.h3}>{l.name}</Text>
                  <Muted>
                    {l.region} · {formatPrice(l.price)}
                  </Muted>
                  <Badge label={STATUS[l.status].label} color={STATUS[l.status].color} />
                </View>
              </Row>
              <Row style={{ marginTop: spacing.md }}>
                <Button title="Edit" small variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/location/new', params: { id: l.id } })} />
                {l.status === 'live' ? (
                  <Button title="Pause" small variant="secondary" style={{ flex: 1 }} onPress={() => store.setLocationStatus(l.id, 'paused')} />
                ) : l.status === 'paused' ? (
                  <Button title="Resume" small style={{ flex: 1 }} onPress={() => store.setLocationStatus(l.id, 'live')} />
                ) : null}
                {l.status === 'live' ? <Button title="View" small variant="secondary" style={{ flex: 1 }} onPress={() => router.push(`/place/${l.id}`)} /> : null}
              </Row>
            </Card>
          ))}
        </View>
      )}

      <Section title="Rental requests">
        {requests.length ? requests.map((r) => <RequestRow key={r.id} r={r} />) : <Muted>Requests for your places will appear here.</Muted>}
      </Section>
    </Screen>
  );
}
