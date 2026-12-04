import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Badge, Button, Card, Empty, ListItem, Muted, Row, Screen, Section } from '../src/components/ui';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

const Stat = ({ label, value }: { label: string; value: number }) => (
  <Card style={{ flex: 1, padding: spacing.md }}>
    <Text style={font.h2}>{value}</Text>
    <Muted>{label}</Muted>
  </Card>
);

/** Admin dashboard: approvals, Hidden Gems and stats. Admins are set on the server (public.admins). */
export default function Admin() {
  const store = useStore();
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

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title="Admins only" />;
  const stats = store.adminStats;
  const hrefOf = (i: (typeof store.reviewQueue)[number]) =>
    i.kind === 'photographer' ? `/photographer/${i.id}?preview=1` : i.kind === 'studio' ? `/studio/${i.id}` : `/place/${i.id}`;

  return (
    <Screen edges={[]}>
      {error ? (
        <Card style={{ marginBottom: spacing.md }}>
          <Text style={[font.label, { color: colors.danger }]}>Could not load admin data</Text>
          <Muted>{error}</Muted>
          <Button title="Try again" small variant="secondary" style={{ marginTop: spacing.sm }} onPress={load} />
        </Card>
      ) : null}
      <Row>
        <Stat label="Published pages" value={(stats?.photographers ?? 0) + (stats?.studios ?? 0)} />
        <Stat label="Free trials" value={stats?.trials ?? 0} />
        <Stat label="Paid" value={stats?.paid ?? 0} />
      </Row>
      <Row style={{ marginTop: spacing.sm }}>
        <Stat label="Users" value={stats?.users ?? 0} />
        <Stat label="Live places" value={stats?.places ?? 0} />
        <Stat label="Requests" value={stats?.requests ?? 0} />
      </Row>

      <Section title="Waiting for approval">
        {loading ? <Muted>Loading…</Muted> : store.reviewQueue.length === 0 ? <Muted>Nothing to review.</Muted> : null}
        {store.reviewQueue.map((p) => (
          <Card key={p.kind + p.id} style={{ marginBottom: spacing.sm }}>
            <Row>
              {p.image ? <Image source={{ uri: p.image }} style={{ width: 56, height: 56, borderRadius: radius.md }} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{p.name || 'Untitled'}</Text>
                <Muted>{p.subtitle}</Muted>
                <Badge
                  label={p.kind === 'photographer' ? 'Photographer page' : p.kind === 'studio' ? 'Studio page' : 'Location listing'}
                  color={colors.accent}
                />
              </View>
              {!backendEnabled && p.kind !== 'location' ? <Button title="Open" small variant="ghost" onPress={() => router.push(hrefOf(p) as never)} /> : null}
            </Row>
            <Row style={{ marginTop: spacing.md }}>
              <Button title="Reject" small variant="secondary" style={{ flex: 1 }} onPress={() => store.reject(p.kind, p.id)} />
              <Button title="Approve" small style={{ flex: 1 }} onPress={() => store.approve(p.kind, p.id)} />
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
        <Muted>No reports yet.</Muted>
      </Section>
    </Screen>
  );
}
