import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { WhatsAppButton } from '../../src/components/contact';
import { Photo } from '../../src/components/Photo';
import { Button, Card, Empty, formatDate, formatDay, InfoRow, Muted, Row, Screen, Section } from '../../src/components/ui';
import { t, tOpt } from '../../src/i18n';
import { whatsappMessage } from '../../src/lib/contact';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import type { BookingRequest } from '../../src/types';

const pageKindOf = (k: BookingRequest['kind']) =>
  k === 'photographer' ? 'photographer' : k === 'collaboration' ? 'creator' : k === 'location' ? 'place' : 'studio';

/** One inquiry: what was asked, and where to continue (chat, or WhatsApp to book). Nothing is booked in the app. */
export default function InquiryDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const r = store.requests.find((x) => x.id === id);
  if (!r) return <Empty icon="chatbox-ellipses-outline" title={t('requests_id.request_not_found')} />;

  const received = r.direction === 'received';
  const otherName = received ? r.fromName : r.targetName;
  const kind = pageKindOf(r.kind);
  // The page I asked, to offer "Book on WhatsApp" when it has a number.
  const page = received
    ? undefined
    : kind === 'photographer'
      ? store.photographers.find((p) => p.id === r.targetId)
      : kind === 'studio'
        ? store.studios.find((p) => p.id === r.targetId)
        : kind === 'creator'
          ? store.creators.find((p) => p.id === r.targetId)
          : store.places.find((p) => p.id === r.targetId);

  const chat = () => {
    const conv = r.conversationId ?? store.openConversation(otherName, received ? '' : r.targetImage, `Request: ${r.serviceType}`, r.kind === 'collaboration', received ? undefined : { kind, id: r.targetId });
    router.push(`/messages/${conv}`);
  };

  return (
    <Screen edges={[]}>
      <Row>
        <Photo uri={r.targetImage} thumb style={{ width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.surface }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Muted>{received ? t('requests_id.inquiry_from') : t('requests_id.inquiry_to')}</Muted>
          <Text style={font.h2}>{otherName}</Text>
          <Muted>{t('requests_id.sent_on', { date: formatDate(r.createdAt) })}</Muted>
        </View>
      </Row>

      <Section title={t('requests_id.details')}>
        <InfoRow icon="camera-outline" label={r.kind === 'collaboration' ? t('requests_id.idea') : t('requests_id.service')} value={tOpt(r.serviceType)} />
        <InfoRow icon="calendar-outline" label={t('requests_id.date_time')} value={t('requests_id.text', { date: formatDay(r.date), time: tOpt(r.time) })} />
        {r.kind !== 'collaboration' && <InfoRow icon="hourglass-outline" label={t('requests_id.duration')} value={t('requests_id.hours', { count: r.durationHours })} />}
        {r.kind !== 'collaboration' && <InfoRow icon="people-outline" label={t('requests_id.people')} value={String(r.people)} />}
        <InfoRow icon="location-outline" label={t('requests_id.location')} value={r.shootLocation} />
        <InfoRow icon="cash-outline" label={t('requests_id.budget')} value={r.budget} />
        <InfoRow icon="gift-outline" label={t('requests_id.offer_type')} value={r.compensation === 'paid' ? t('requests_id.paid') : r.compensation === 'barter' ? t('requests_id.barter_content_exchange') : null} />
        <InfoRow icon="document-text-outline" label={t('requests_id.notes')} value={r.notes} />
      </Section>

      <Card style={{ marginTop: spacing.lg, backgroundColor: colors.surface, borderWidth: 0 }}>
        <Muted>{received ? t('requests_id.whatsapp_note_received') : t('requests_id.whatsapp_note')}</Muted>
      </Card>

      <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        {page ? <WhatsAppButton page={{ ...page, kind }} message={whatsappMessage[kind](otherName)} /> : null}
        <Button
          title={received ? t('requests_id.reply_in_chat') : t('requests_id.open_chat')}
          icon="chatbubble-outline"
          variant={page ? 'secondary' : 'primary'}
          onPress={chat}
        />
      </View>
    </Screen>
  );
}
