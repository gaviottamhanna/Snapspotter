import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Text, View } from 'react-native';
import { Body, Button, Card, Empty, Field, InfoRow, Muted, Row, Screen, Section, StatusBadge } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

export default function RequestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const r = store.requests.find((x) => x.id === id);
  const [price, setPrice] = useState('');
  const [offerDate, setOfferDate] = useState(r ? `${r.date}, ${r.time}` : '');
  const [includes, setIncludes] = useState('');
  if (!r) return <Empty icon="calendar-outline" title="Request not found" />;

  const received = r.direction === 'received';
  const otherName = received ? r.fromName : r.targetName;

  const message = () => {
    const conv = r.conversationId ?? store.openConversation(otherName, received ? '' : r.targetImage, `Request: ${r.serviceType}`, r.kind === 'collaboration', received ? undefined : { kind: r.kind === 'photographer' ? 'photographer' : r.kind === 'collaboration' ? 'creator' : r.kind === 'location' ? 'place' : 'studio', id: r.targetId });
    router.push(`/messages/${conv}`);
  };

  return (
    <Screen edges={[]}>
      <Row>
        <Image source={{ uri: r.targetImage }} style={{ width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.surface }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Muted>{received ? 'Request from' : 'Request to'}</Muted>
          <Text style={font.h2}>{otherName}</Text>
          <StatusBadge status={r.status} />
        </View>
      </Row>

      <Section title="Details">
        <InfoRow icon="camera-outline" label={r.kind === 'collaboration' ? 'Idea' : 'Service'} value={r.serviceType} />
        <InfoRow icon="calendar-outline" label="Date & time" value={`${r.date} · ${r.time}`} />
        {r.kind !== 'collaboration' && <InfoRow icon="hourglass-outline" label="Duration" value={`${r.durationHours} hours`} />}
        {r.kind !== 'collaboration' && <InfoRow icon="people-outline" label="People" value={String(r.people)} />}
        <InfoRow icon="location-outline" label="Location" value={r.shootLocation} />
        <InfoRow icon="cash-outline" label="Budget" value={r.budget} />
        <InfoRow icon="gift-outline" label="Offer type" value={r.compensation === 'paid' ? 'Paid' : r.compensation === 'barter' ? 'Barter / content exchange' : null} />
        <InfoRow icon="document-text-outline" label="Notes" value={r.notes} />
      </Section>

      {r.offer ? (
        <Section title="Offer">
          <Card style={{ borderColor: colors.info }}>
            <Text style={[font.h1, { color: colors.text }]}>${r.offer.price}</Text>
            <Muted>{r.offer.date}</Muted>
            <Body style={{ marginTop: spacing.sm }}>{r.offer.includes}</Body>
          </Card>
        </Section>
      ) : null}

      {/* Client side */}
      {!received && r.status === 'offer_received' ? (
        <Row style={{ marginTop: spacing.lg }}>
          <Button title="Decline" variant="secondary" style={{ flex: 1 }} onPress={() => store.setRequestStatus(r.id, 'declined')} />
          <Button
            title="Accept offer"
            style={{ flex: 1.5 }}
            onPress={() => {
              store.setRequestStatus(r.id, 'confirmed');
              Alert.alert('Booking confirmed', `Your booking with ${otherName} is confirmed.`);
            }}
          />
        </Row>
      ) : null}

      {/* Professional side: reply with an offer */}
      {received && r.status === 'pending' ? (
        <Section title="Reply with an offer">
          <Field label="Price (USD)" value={price} onChangeText={setPrice} keyboardType="number-pad" placeholder="e.g. 180" />
          <Field label="Date & time" value={offerDate} onChangeText={setOfferDate} hint="Change it to suggest another time." />
          <Field label="What's included" value={includes} onChangeText={setIncludes} multiline placeholder="e.g. 1 hour, 25 edited photos, online gallery" />
          <Row>
            <Button title="Decline" variant="secondary" style={{ flex: 1 }} onPress={() => store.setRequestStatus(r.id, 'declined')} />
            <Button
              title="Send offer"
              style={{ flex: 1.5 }}
              disabled={!Number(price) || !includes.trim()}
              onPress={() => store.sendOffer(r.id, { price: Number(price), date: offerDate, includes: includes.trim() })}
            />
          </Row>
        </Section>
      ) : null}

      {received && r.status === 'confirmed' ? (
        <Button title="Mark as completed" variant="secondary" style={{ marginTop: spacing.lg }} onPress={() => store.setRequestStatus(r.id, 'completed')} />
      ) : null}

      <Button title="Message" icon="chatbubble-outline" variant="secondary" style={{ marginTop: spacing.lg }} onPress={message} />
      {!received && ['pending', 'offer_received', 'confirmed'].includes(r.status) ? (
        <Button title="Cancel request" variant="ghost" onPress={() => store.setRequestStatus(r.id, 'cancelled')} />
      ) : null}
    </Screen>
  );
}
