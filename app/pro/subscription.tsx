import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Badge, Body, Button, Card, Chip, Empty, Muted, Row, Screen, Section, formatDate } from '../../src/components/ui';
import {
  BASIC_PHOTO_LIMIT,
  PAID_PHOTO_LIMIT,
  PRICE_PHOTOGRAPHER,
  PRICE_STUDIO,
  ProKind,
  TRIAL_DAYS,
  useStore,
} from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

const Feature = ({ on, text }: { on: boolean; text: string }) => (
  <Row style={{ paddingVertical: 4 }}>
    <Ionicons name={on ? 'checkmark-circle' : 'close-circle-outline'} size={18} color={on ? colors.success : colors.textMuted} />
    <Body style={{ flex: 1, color: on ? colors.text : colors.textMuted }}>{text}</Body>
  </Row>
);

export default function Subscription() {
  const params = useLocalSearchParams<{ kind?: ProKind }>();
  const store = useStore();
  const available: ProKind[] = [store.photographer && 'photographer', store.studio && 'studio'].filter(Boolean) as ProKind[];
  const [kind, setKind] = useState<ProKind | undefined>(params.kind ?? available[0]);
  const page = kind === 'photographer' ? store.photographer : kind === 'studio' ? store.studio : null;
  if (!kind || !page)
    return (
      <Empty
        icon="star-outline"
        title="No professional page yet"
        text="Create a photographer or studio page to see plans."
        action={<Button title="Become a Photographer" onPress={() => router.replace('/pro/photographer')} />}
      />
    );

  const price = kind === 'photographer' ? PRICE_PHOTOGRAPHER : PRICE_STUDIO;
  const sub = page.subscription;
  const start = sub.trialStart ?? Date.now();
  const end = sub.trialEnd ?? Date.now() + TRIAL_DAYS * 86400000;
  const isPublished = page.status === 'published';

  return (
    <Screen edges={[]}>
      {available.length > 1 ? (
        <Row style={{ marginBottom: spacing.lg }}>
          {available.map((k) => (
            <Chip key={k} label={k === 'photographer' ? 'Photographer page' : 'Studio page'} selected={k === kind} onPress={() => setKind(k)} />
          ))}
        </Row>
      ) : null}

      <Card style={{ backgroundColor: colors.surface, borderWidth: 0 }}>
        <Muted>Current plan</Muted>
        <Row>
          <Text style={font.h2}>{sub.plan === 'basic' ? 'Basic' : sub.plan === 'trial' ? 'Free trial' : 'Paid plan'}</Text>
          {sub.plan === 'trial' ? <Badge label={`Ends ${formatDate(end)}`} color={colors.goldText} /> : null}
        </Row>
        {sub.plan === 'trial' ? <Muted>Started {formatDate(start)}. Inquiries during trial: {page.inquiriesDuringTrial}</Muted> : null}
      </Card>

      <Section title="Basic — free">
        <Card>
          <Feature on text="Public professional page" />
          <Feature on text={`Up to ${BASIC_PHOTO_LIMIT} published photos`} />
          <Feature on text="Receive inquiries and booking requests" />
          <Feature on={false} text="Publish more photos" />
        </Card>
      </Section>

      <Section title={`Paid — $${price}/month`}>
        <Card style={{ borderColor: colors.primary, borderWidth: 2 }}>
          <Feature on text="Everything in Basic" />
          <Feature on text={`Up to ${PAID_PHOTO_LIMIT} published photos`} />
          <Feature on text="More visibility in Explore and on the Map" />
          <Feature on text="Find and invite Creators" />
        </Card>
      </Section>

      {sub.plan === 'basic' && !sub.trialUsed ? (
        <Section title="2-month free trial">
          <Body>
            Try the paid features free for 2 months. If you start today, your trial runs from{' '}
            <Text style={{ fontWeight: '700' }}>{formatDate(start)}</Text> to <Text style={{ fontWeight: '700' }}>{formatDate(end)}</Text>.
          </Body>
          <Muted style={{ marginTop: spacing.sm }}>
            One trial per professional page. If you don't subscribe after the trial, your page stays visible with 5 photos you choose; the rest stay
            saved as drafts.
          </Muted>
          <Button
            title="Start free trial"
            style={{ marginTop: spacing.lg }}
            disabled={!isPublished}
            onPress={async () => {
              const res = await store.startTrial(kind);
              if (res.ok) Alert.alert('Trial started', `Enjoy 2 months of paid features until ${formatDate(end)}.`);
              else Alert.alert('Trial not started', res.error);
            }}
          />
          {!isPublished ? <Muted style={{ marginTop: spacing.sm }}>Your page must be published before starting the trial, so it counts while clients can see you.</Muted> : null}
        </Section>
      ) : null}

      {sub.plan !== 'paid' ? (
        <Button
          title={`Subscribe — $${price}/month`}
          variant={sub.plan === 'trial' ? 'primary' : 'secondary'}
          style={{ marginTop: spacing.xl }}
          onPress={() =>
            Alert.alert('Subscribe', `Subscribe for $${price}/month?`, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Subscribe', onPress: () => store.subscribe(kind) },
            ])
          }
        />
      ) : (
        <Muted style={{ marginTop: spacing.xl, textAlign: 'center' }}>You're subscribed. Thank you!</Muted>
      )}

      {__DEV__ && sub.plan === 'trial' ? (
        <View style={{ marginTop: spacing.xl }}>
          <Button title="[Dev] Simulate trial ending" variant="ghost" onPress={() => store.expireTrial(kind)} />
        </View>
      ) : null}
    </Screen>
  );
}
