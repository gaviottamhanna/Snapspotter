import { watermarkText } from '../../src/components/Photo';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect } from 'react';
import { Linking, Text, View } from 'react-native';
import { InstagramButton, WhatsAppButton, pageHasWhatsApp } from '../../src/components/contact';
import { whatsappMessage } from '../../src/lib/contact';
import { googleMapsUrl } from '../../src/lib/mapsLink';
import { SaveButton } from '../../src/components/cards';
import { Badge, Button, Card, Carousel, Empty, InfoRow, Muted, Row, Screen, Section, withLbp, NameLine } from '../../src/components/ui';
import { REGION_CENTERS } from '../../src/data/mock';
import { AddPhotosPrompt } from '../../src/components/AddPhotosPrompt';
import { MY_STUDIO_ID, useStore } from '../../src/store/AppStore';
import { SafetyActions } from '../../src/components/Safety';
import { ReviewsSection } from '../../src/components/Reviews';
import { AcceptsCodesBadge } from '../../src/components/CodePartner';
import { ReelsList } from '../../src/components/Reels';
import { pageId as serverPageId } from '../../src/lib/remote';
import { colors, font, spacing } from '../../src/theme';
import type { Studio } from '../../src/types';
import { t, tOpt } from '../../src/i18n';
import { takeViewSource, useViewSource } from '../../src/lib/viewSource';
import { ShareShoot } from '../../src/components/ShareShoot';
import { ClaimThisPage } from '../../src/components/ClaimThisPage';
import { PageMiniSessions } from '@/components/MiniSessions';

export default function StudioProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  useViewSource('studio');
  let s: Studio | undefined = store.studios.find((x) => x.id === id);
  // Preview my own studio page before it is published.
  if (!s && id === MY_STUDIO_ID && store.studio) {
    const me = store.studio;
    const pub = me.photos.filter((x) => x.published);
    s = {
      id,
      name: me.name,
      address: me.address,
      region: me.region ?? 'Beirut',
      images: [...pub.filter((x) => x.id === me.coverId), ...pub.filter((x) => x.id !== me.coverId)].map((x) => x.uri),
      equipment: me.equipment.split(',').map((x) => x.trim()).filter(Boolean),
      backdrops: me.backdrops.split(',').map((x) => x.trim()).filter(Boolean),
      hours: me.hours,
      offersRental: me.offersRental,
      offersSessions: me.offersSessions,
      rentalPricePerHour: me.rentalPricePerHour ? Number(me.rentalPricePerHour) : null,
      sessionPrice: me.sessionPrice ? Number(me.sessionPrice) : null,
      coords: me.pin ?? REGION_CENTERS[me.region ?? 'Beirut'],
      pinSet: !!me.pin,
      premium: me.subscription.plan === 'paid' && (me.subscription.tier === 'premium' || me.subscription.tier === 'house'),
      mapsUrl: me.mapsUrl,
    };
  }
  useEffect(() => {
    if (s) {
      store.recordView('studio', s.id);
      store.track({ kind: 'view', pageKind: 'studio', pageId: s.id, ...takeViewSource() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s?.id]);
  if (!s) return <Empty icon="business-outline" title={t('studio_id.studio_not_found')} />;
  const studio = s;
  const isPreview = id === MY_STUDIO_ID && store.studio?.status !== 'published';
  const photographer = studio.photographerId ? store.photographers.find((p) => p.id === studio.photographerId) : undefined;

  return (
    <Screen padded={false} edges={[]} underHeader>
      {studio.images.length ? (
        <Carousel images={studio.images} height={380} rounded={false} watermark={watermarkText(studio.watermark, studio.name)} viewer />
      ) : id === MY_STUDIO_ID ? (
        <AddPhotosPrompt style={{ margin: spacing.lg, marginTop: 100 }} onPress={() => router.push({ pathname: '/pro/portfolio', params: { kind: 'studio' } })} />
      ) : (
        <View style={{ height: 100 }} />
      )}
      <View style={{ padding: spacing.lg, paddingBottom: spacing.xxl * 2 }}>
        {isPreview ? <Badge label={t('studio_id.preview_not_published_yet')} color={colors.goldText} /> : null}
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginTop: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <NameLine name={studio.name} verified={studio.verified} pro={studio.pro} premium={studio.premium} style={font.h1} withLabel notVerified={!studio.verified} />
            <Muted>
              {studio.address} · {tOpt(studio.region)}
            </Muted>
          </View>
          <SaveButton kind="studio" id={studio.id} />
        </Row>

        <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
          {!isPreview ? <WhatsAppButton page={{ ...studio, kind: 'studio' }} message={whatsappMessage.studio(studio.name)} /> : null}
          {!isPreview ? <PageMiniSessions kind="studio" page={{ ...studio, kind: 'studio' }} name={studio.name} /> : null}
          <InstagramButton page={{ ...studio, kind: 'studio' }} />
          {/* Owner (12 Dec 2026): every studio opens in Google Maps (its link, its pin, or a search for its address). */}
          <Button title={t('studio_id.open_in_google_maps')} icon="navigate-outline" variant="secondary" onPress={() => void Linking.openURL(googleMapsUrl(studio))} />
          {!isPreview ? <ShareShoot kind="studio" id={studio.id} slug={studio.slug} name={studio.name} defaultPlace={studio.name} /> : null}
        </View>

        <Row style={{ marginTop: spacing.md, flexWrap: 'wrap' }}>
          {studio.offersSessions ? <Badge label={t('studio_id.photography_sessions')} color={colors.accent} /> : null}
          {studio.offersRental ? <Badge label={t('studio_id.space_rental')} color={colors.accent} /> : null}
        </Row>

        <Section title={t('studio_id.services')}>
          <View style={{ gap: spacing.sm }}>
            {studio.offersSessions ? (
              <Card>
                <Text style={font.h3}>{t('studio_id.photoshoot_at_the_studio')}</Text>
                <Muted>{t('studio_id.the_studio_s_team_photographs')}</Muted>
                <Text style={[font.h3, { color: colors.primary, marginVertical: spacing.sm }]}>
                  {studio.sessionPrice ? withLbp(t('studio_id.from', { sessionPrice: studio.sessionPrice }), studio.sessionPrice) : t('studio_id.ask_for_price')}
                </Text>
                <Button
                  title={t('studio_id.ask_about_a_photoshoot')}
                  variant={pageHasWhatsApp({ ...studio, kind: 'studio' }) ? 'secondary' : 'primary'}
                  disabled={isPreview}
                  onPress={() => router.push({ pathname: '/request/new', params: { kind: 'studio_session', id: studio.id } })}
                />
              </Card>
            ) : null}
            {studio.offersRental ? (
              <Card>
                <Text style={font.h3}>{t('studio_id.studio_rental')}</Text>
                <Muted>{t('studio_id.rent_the_space_with_lights')}</Muted>
                <Text style={[font.h3, { color: colors.primary, marginVertical: spacing.sm }]}>
                  {studio.rentalPricePerHour ? withLbp(t('price.per_hour', { amount: studio.rentalPricePerHour }), studio.rentalPricePerHour) : t('studio_id.ask_for_price')}
                </Text>
                <Button
                  title={t('studio_id.ask_about_studio_rental')}
                  variant={pageHasWhatsApp({ ...studio, kind: 'studio' }) ? 'secondary' : 'primary'}
                  disabled={isPreview}
                  onPress={() => router.push({ pathname: '/request/new', params: { kind: 'studio_rental', id: studio.id } })}
                />
              </Card>
            ) : null}
          </View>
        </Section>

        <Section title={t('studio_id.details')}>
          <InfoRow icon="time-outline" label={t('studio_id.working_hours')} value={studio.hours} />
          <InfoRow icon="flash-outline" label={t('studio_id.equipment')} value={studio.equipment.join(', ')} />
          <InfoRow icon="color-palette-outline" label={t('studio_id.backdrops')} value={studio.backdrops.join(', ')} />
        </Section>

        {photographer ? (
          <Section title={t('studio_id.photographer')}>
            <Button
              title={t('studio_id.view_s_portfolio', { name: photographer.name })}
              variant="secondary"
              icon="camera-outline"
              onPress={() => router.push(`/photographer/${photographer.id}`)}
            />
          </Section>
        ) : null}

        <Button
          title={t('studio_id.message_studio')}
          icon="chatbubble-outline"
          variant="ghost"
          disabled={isPreview}
          style={{ marginTop: spacing.lg }}
          onPress={() => router.push(`/messages/${store.openConversation(studio.name, studio.images[0] ?? '', 'Studio profile', false, { kind: 'studio', id: studio.id })}`)}
        />
        {studio.unclaimed && !isPreview ? <ClaimThisPage kind="studio" id={studio.id} /> : null}
        <AcceptsCodesBadge kind="studio" id={id === MY_STUDIO_ID ? (store.authUid ? serverPageId('studio', store.authUid) : '') : studio.id} />
        <ReelsList kind="studio" id={id === MY_STUDIO_ID ? (store.authUid ? serverPageId('studio', store.authUid) : '') : studio.id} />
        <ReviewsSection kind="studio" id={studio.id} name={studio.name} isOwner={id === MY_STUDIO_ID} />
        {id !== MY_STUDIO_ID ? (
          <SafetyActions target={{ kind: 'studio', id: studio.id, name: studio.name }} alsoHide={studio.photographerId ? [studio.photographerId] : []} afterBlock={() => router.back()} />
        ) : null}
      </View>
    </Screen>
  );
}
