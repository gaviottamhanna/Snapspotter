import type { Place } from '../../src/types';
import { router, useLocalSearchParams } from 'expo-router';
import { takeViewSource, useViewSource } from '../../src/lib/viewSource';
import { SafetyActions } from '../../src/components/Safety';
import { SunWeather } from '../../src/components/SunWeather';
import { ReviewsSection } from '../../src/components/Reviews';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, Share, Text, View } from 'react-native';
import { InstagramButton, WhatsAppButton, pageHasWhatsApp } from '../../src/components/contact';
import { whatsappMessage } from '../../src/lib/contact';
import { SaveButton } from '../../src/components/cards';
import { PhotoCredit } from '../../src/components/PhotoCredit';
import { Badge, Body, Button, Carousel, Empty, InfoRow, Muted, Row, Screen, Section, formatPrice } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { Ionicons } from '@expo/vector-icons';
import { t, tJoin, tOpt } from '../../src/i18n';
import { placeName, placeText } from '../../src/lib/localized';
import { placeLink } from '../../src/lib/shootDetails';
import { ClaimThisPage } from '../../src/components/ClaimThisPage';
import { hidePlacePhoto } from '../../src/lib/remote';

const ACCESS = {
  public: { label: t('place_id.public_open_to_everyone'), color: colors.success },
  private: { label: t('place_id.private_book_with_the_owner'), color: colors.accent },
  permission: { label: t('place_id.needs_permission_in_advance'), color: colors.warning },
};

export default function PlaceDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { places, myLocations, track, isAdmin, refresh } = useStore();
  // snapspotter.app/place/<slug> links open here too.
  const place = places.find((p) => p.id === id || p.slug === id) ?? myLocations.find((p) => p.id === id);
  const [photoIndex, setPhotoIndex] = useState(0);
  useViewSource(`place:${id}`);
  useEffect(() => {
    if (place && !myLocations.some((l) => l.id === place.id))
      track({ kind: 'view', pageKind: 'place', pageId: place.id, region: place.region, ...takeViewSource() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place?.id]);
  if (!place) return <Empty icon="image-outline" title={t('place_id.place_not_found')} />;

  // A place with a warning shows it once more before leaving the app for directions.
  const directions = () => {
    const warning = placeText(place, 'warning');
    if (!warning) return openDirections();
    Alert.alert(t('warnings.before_you_go'), warning, [
      { text: t('warnings.cancel'), style: 'cancel' },
      { text: t('warnings.go'), onPress: openDirections },
    ]);
  };
  const openDirections = () => {
    const { latitude, longitude } = place.coords;
    const url =
      Platform.OS === 'ios'
        ? `comgooglemaps://?daddr=${latitude},${longitude}`
        : `google.navigation:q=${latitude},${longitude}`;
    const web = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
    Linking.canOpenURL(url)
      .then((ok) => Linking.openURL(ok ? url : web))
      .catch(() => Linking.openURL(web));
  };

  const terms = [
    place.allowsCommercial != null && `${t('place_id.commercial')}: ${place.allowsCommercial ? t('place_id.yes') : t('place_id.no')}`,
    place.allowsVideo != null && `${t('place_id.video')}: ${place.allowsVideo ? t('place_id.yes') : t('place_id.no')}`,
    place.allowsCrew != null && `${t('place_id.crew')}: ${place.allowsCrew ? t('place_id.yes') : t('place_id.no')}`,
    place.minBookingHours && t('place_id.min_booking', { count: place.minBookingHours }),
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <Screen padded={false} edges={[]} underHeader>
      <Carousel images={place.images.map((i) => i.url)} height={460} rounded={false} onIndexChange={setPhotoIndex} viewer
        onDelete={isAdmin ? async (i) => { await hidePlacePhoto(place.id, place.images[i].url); setPhotoIndex(0); await refresh(); } : undefined} />
      <PhotoCredit photo={place.images[photoIndex]} />
      {/* Owner (13 Dec 2026): anyone can add a photo; an admin accepts it and it shows with their name. */}
      {places.some((p) => p.id === place.id) ? (
        <Pressable onPress={() => router.push({ pathname: '/place/add-photo', params: { id: place.id } })} accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>
          <Ionicons name="camera-outline" size={18} color={colors.primary} />
          <Text style={[font.label, { color: colors.primary }]}>{t('place_photos.add_button')}</Text>
        </Pressable>
      ) : null}
      <View style={{ padding: spacing.lg }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={font.h1}>{placeName(place)}</Text>
            <Muted>
              {tJoin([place.region, place.type])}
            </Muted>
          </View>
          <SaveButton kind="place" id={place.id} />
        </Row>

        <Row style={{ marginTop: spacing.md, flexWrap: 'wrap' }}>
          <Badge label={ACCESS[place.access].label} color={ACCESS[place.access].color} />
          {place.hiddenGem ? <Badge label={t('place_id.hidden_gem')} color={colors.goldText} /> : null}
          {/* Owner (22 Dec 2026): bookable locations vs free photography spots. */}
          <Badge label={place.isRental ? t('location_details.bookable') : t('location_details.free_spot')} color={place.isRental ? colors.primary : colors.success} />
        </Row>

        <Text style={[font.h2, { marginTop: spacing.lg, color: place.price.kind === 'free' ? colors.success : colors.text }]}>
          {formatPrice(place.price)}
        </Text>
        {place.priceDay ? <Text style={[font.label, { marginTop: 2 }]}>{t('location_details.per_day', { amount: place.priceDay })}</Text> : null}
        <LocationDetails place={place} />

        {placeText(place, 'warning') ? (
          <View
            accessibilityRole="alert"
            style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.danger + '14', borderWidth: 1, borderColor: colors.danger }}
          >
            <Ionicons name="warning-outline" size={20} color={colors.danger} />
            <View style={{ flex: 1 }}>
              <Text style={[font.label, { color: colors.danger }]}>{t('place_id.warning')}</Text>
              <Body>{placeText(place, 'warning')}</Body>
            </View>
          </View>
        ) : null}

        <Section title={t('place_id.about_this_place')}>
          <Body>{placeText(place, 'description')}</Body>
        </Section>

        <Section title={t('place_id.practical_details')}>
          <InfoRow icon="time-outline" label={t('place_id.opening_hours')} value={place.hours && tOpt(place.hours)} />
          <InfoRow icon="car-outline" label={t('place_id.parking')} value={place.parking == null ? null : place.parking ? t('place_id.available') : t('place_id.no_parking')} />
          <InfoRow icon="people-outline" label={t('place_id.max_people')} value={place.maxPeople ? String(place.maxPeople) : null} />
          <InfoRow icon="sunny-outline" label={t('place_id.best_time')} value={placeText(place, 'bestTime')} />
          <InfoRow icon="people-circle-outline" label={t('place_id.crowd')} value={place.crowd ? t(`place_id.crowd_${place.crowd}`) : null} />
          <InfoRow icon="ticket-outline" label={t('place_id.entry')} value={entryText(place)} />
          <InfoRow icon="document-lock-outline" label={t('place_id.permit')} value={placeText(place, 'permitNote')} />
          <InfoRow icon="document-text-outline" label={t('place_id.shooting_rules')} value={placeText(place, 'rules')} />
          <InfoRow icon="checkbox-outline" label={t('place_id.terms')} value={terms || null} />
          <InfoRow
            icon="location-outline"
            label={t('place_id.location')}
            value={place.exactLocationVisible ? t('place_id.exact_location_shown_on_map') : t('place_id.approximate_area_the_owner_shares')}
          />
        </Section>

        <SunWeather coords={place.coords} />

        <View style={{ gap: spacing.sm, marginTop: spacing.xl }}>
          <WhatsAppButton page={{ ...place, kind: 'place' }} message={whatsappMessage.place(placeName(place))} />
          {place.isRental ? (
            <Button
              title={t('place_id.send_inquiry')}
              icon="mail-outline"
              variant={pageHasWhatsApp({ ...place, kind: 'place' }) ? 'secondary' : 'primary'}
              onPress={() => router.push({ pathname: '/request/new', params: { kind: 'location', id: place.id } })}
            />
          ) : null}
          {place.exactLocationVisible ? <Button title={t('place_id.get_directions')} icon="navigate-outline" variant={place.isRental ? 'secondary' : 'primary'} onPress={directions} /> : null}
          <InstagramButton page={{ ...place, kind: 'place' }} />
          <Button
            title={t('place_id.share')}
            icon="share-outline"
            variant="secondary"
            onPress={() => Share.share({ message: `${t('place_id.on_snapspotter', { name: placeName(place), region: tOpt(place.region) })}\n${placeLink(place)}` })}
          />
        </View>
        {isAdmin && !myLocations.some((l) => l.id === place.id) ? (
          <Button
            title={t('place_info.edit')}
            icon="create-outline"
            variant="ghost"
            small
            style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}
            onPress={() => router.push({ pathname: '/place-info', params: { id: place.id } })}
          />
        ) : null}
        {place.unclaimed && place.isRental ? <ClaimThisPage kind="place" id={place.id} /> : null}
        <ReviewsSection kind="place" id={place.id} name={placeName(place)} isOwner={myLocations.some((l) => l.id === place.id)} />
        {!myLocations.some((l) => l.id === place.id) ? (
          <SafetyActions
            target={{ kind: 'place', id: place.id, name: placeName(place) }}
            canBlock={!!place.ownerId || place.isRental}
            afterBlock={() => router.back()}
          />
        ) : null}
      </View>
    </Screen>
  );
}

/** Entry for visitors: "Free to visit", the fee, or "Price to be confirmed" (owner's list, 9 Dec 2026). */
function entryText(place: Place): string | null {
  const fee = placeText(place, 'entryFee');
  if (place.entryStatus === 'free') return fee ? `${t('place_id.entry_free')} · ${fee}` : t('place_id.entry_free');
  if (place.entryStatus === 'check') return fee ? `${fee} · ${t('place_id.entry_check')}` : t('place_id.entry_check');
  if (place.entryStatus === 'paid') return fee ? `${fee} · ${t('place_id.entry_paid_note')}` : null;
  return null;
}

/** Suitable for, style, indoor/outdoor, features and facilities (owner, 22 Dec 2026). */
function LocationDetails({ place }: { place: Place }) {
  const chips = [
    ...(place.suitableFor ?? []).map((u) => t(`location_details.use_${u}`)),
    ...(place.styles ?? []).map((x) => t(`location_details.style_${x}`)),
    ...(place.environment ? [t(`location_details.env_${place.environment}`)] : []),
    ...(place.features ?? []).map((f) => t(`location_details.feature_${f}`)),
  ];
  const facilities = placeText(place, 'facilities');
  if (!chips.length && !facilities && !place.maxPeople) return null;
  return (
    <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
      {chips.length ? (
        <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
          {chips.map((c) => (
            <Badge key={c} label={c} color={colors.textMuted} />
          ))}
        </Row>
      ) : null}
      {place.maxPeople && place.isRental ? <Muted>{t('location_details.capacity', { count: place.maxPeople })}</Muted> : null}
      {facilities ? <Muted>{t('location_details.facilities')}: {facilities}</Muted> : null}
    </View>
  );
}
