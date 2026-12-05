import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Body, Button, Card, Empty, Field, formatDay, InfoRow, Muted, Row, Screen, Section, StatusBadge } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { Photo } from '../../src/components/Photo';
import { t, tOpt } from '../../src/i18n';

export default function RequestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const r = store.requests.find((x) => x.id === id);
  const [price, setPrice] = useState('');
  const [offerDate, setOfferDate] = useState(r ? `${formatDay(r.date)}, ${tOpt(r.time)}` : '');
  const [includes, setIncludes] = useState('');
  if (!r) return <Empty icon="calendar-outline" title={t('requests_id.request_not_found')} />;

  const received = r.direction === 'received';
  const otherName = received ? r.fromName : r.targetName;

  const message = () => {
    const conv = r.conversationId ?? store.openConversation(otherName, received ? '' : r.targetImage, `Request: ${r.serviceType}`, r.kind === 'collaboration', received ? undefined : { kind: r.kind === 'photographer' ? 'photographer' : r.kind === 'collaboration' ? 'creator' : r.kind === 'location' ? 'place' : 'studio', id: r.targetId });
    router.push(`/messages/${conv}`);
  };

  return (
    <Screen edges={[]}>
      <Row>
        <Photo uri={r.targetImage} thumb style={{ width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.surface }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Muted>{received ? t('requests_id.request_from') : t('requests_id.request_to')}</Muted>
          <Text style={font.h2}>{otherName}</Text>
          <StatusBadge status={r.status} />
        </View>
      </Row>

      <Section title={t('requests_id.details')}>
        <InfoRow icon="camera-outline" label={r.kind === 'collaboration' ? t('requests_id.idea') : t('requests_id.service')} value={r.serviceType} />
        <InfoRow icon="calendar-outline" label={t('requests_id.date_time')} value={t('requests_id.text', { date: formatDay(r.date), time: tOpt(r.time) })} />
        {r.kind !== 'collaboration' && <InfoRow icon="hourglass-outline" label={t('requests_id.duration')} value={t('requests_id.hours', { count: r.durationHours })} />}
        {r.kind !== 'collaboration' && <InfoRow icon="people-outline" label={t('requests_id.people')} value={String(r.people)} />}
        <InfoRow icon="location-outline" label={t('requests_id.location')} value={r.shootLocation} />
        <InfoRow icon="cash-outline" label={t('requests_id.budget')} value={r.budget} />
        <InfoRow icon="gift-outline" label={t('requests_id.offer_type')} value={r.compensation === 'paid' ? t('requests_id.paid') : r.compensation === 'barter' ? t('requests_id.barter_content_exchange') : null} />
        <InfoRow icon="document-text-outline" label={t('requests_id.notes')} value={r.notes} />
      </Section>

      {r.offer ? (
        <Section title={t('requests_id.offer')}>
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
          <Button title={t('requests_id.decline')} variant="secondary" style={{ flex: 1 }} onPress={() => store.setRequestStatus(r.id, 'declined')} />
          <Button
            title={t('requests_id.accept_offer')}
            style={{ flex: 1.5 }}
            onPress={() => {
              store.setRequestStatus(r.id, 'confirmed');
              Alert.alert(t('requests_id.booking_confirmed'), t('requests_id.your_booking_with_is_confirmed', { otherName: otherName }));
            }}
          />
        </Row>
      ) : null}

      {/* Professional side: reply with an offer */}
      {received && r.status === 'pending' ? (
        <Section title={t('requests_id.reply_with_an_offer')}>
          <Field label={t('requests_id.price_usd')} value={price} onChangeText={setPrice} keyboardType="number-pad" placeholder={t('requests_id.e_g_180')} />
          <Field label={t('requests_id.date_time')} value={offerDate} onChangeText={setOfferDate} hint={t('requests_id.change_it_to_suggest_another')} />
          <Field label={t('requests_id.what_s_included')} value={includes} onChangeText={setIncludes} multiline placeholder={t('requests_id.e_g_1_hour_25')} />
          <Row>
            <Button title={t('requests_id.decline')} variant="secondary" style={{ flex: 1 }} onPress={() => store.setRequestStatus(r.id, 'declined')} />
            <Button
              title={t('requests_id.send_offer')}
              style={{ flex: 1.5 }}
              disabled={!Number(price) || !includes.trim()}
              onPress={() => store.sendOffer(r.id, { price: Number(price), date: offerDate, includes: includes.trim() })}
            />
          </Row>
        </Section>
      ) : null}

      {received && r.status === 'confirmed' ? (
        <Button title={t('requests_id.mark_as_completed')} variant="secondary" style={{ marginTop: spacing.lg }} onPress={() => store.setRequestStatus(r.id, 'completed')} />
      ) : null}

      <Button title={t('requests_id.message')} icon="chatbubble-outline" variant="secondary" style={{ marginTop: spacing.lg }} onPress={message} />
      {!received && ['pending', 'offer_received', 'confirmed'].includes(r.status) ? (
        <Button title={t('requests_id.cancel_request')} variant="ghost" onPress={() => store.setRequestStatus(r.id, 'cancelled')} />
      ) : null}
    </Screen>
  );
}
