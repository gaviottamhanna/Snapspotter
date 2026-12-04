import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Linking, Platform, Share, Text, View } from 'react-native';
import { InstagramButton, WhatsAppButton } from '../../src/components/contact';
import { whatsappMessage } from '../../src/lib/contact';
import { SaveButton } from '../../src/components/cards';
import { Badge, Body, Button, Carousel, Empty, InfoRow, Muted, Row, Screen, Section, formatPrice } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

const ACCESS = {
  public: { label: 'Public — open to everyone', color: colors.success },
  private: { label: 'Private — book with the owner', color: colors.accent },
  permission: { label: 'Needs permission in advance', color: colors.warning },
};

export default function PlaceDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { places, myLocations } = useStore();
  const place = places.find((p) => p.id === id) ?? myLocations.find((p) => p.id === id);
  if (!place) return <Empty icon="image-outline" title="Place not found" />;

  const directions = () => {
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
    place.allowsCommercial != null && `Commercial shoots: ${place.allowsCommercial ? 'yes' : 'no'}`,
    place.allowsVideo != null && `Video: ${place.allowsVideo ? 'yes' : 'no'}`,
    place.allowsCrew != null && `Production crew: ${place.allowsCrew ? 'yes' : 'no'}`,
    place.minBookingHours && `Minimum booking: ${place.minBookingHours}h`,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <Screen padded={false} edges={[]}>
      <Carousel images={place.images} height={460} rounded={false} />
      <View style={{ padding: spacing.lg }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={font.h1}>{place.name}</Text>
            <Muted>
              {place.region} · {place.type}
            </Muted>
          </View>
          <SaveButton kind="place" id={place.id} />
        </Row>

        <Row style={{ marginTop: spacing.md, flexWrap: 'wrap' }}>
          <Badge label={ACCESS[place.access].label} color={ACCESS[place.access].color} />
          {place.hiddenGem ? <Badge label="Hidden Gem" color={colors.goldText} /> : null}
        </Row>

        <Text style={[font.h2, { marginTop: spacing.lg, color: place.price.kind === 'free' ? colors.success : colors.text }]}>
          {formatPrice(place.price)}
        </Text>

        <Section title="About this place">
          <Body>{place.description}</Body>
        </Section>

        <Section title="Practical details">
          <InfoRow icon="time-outline" label="Opening hours" value={place.hours} />
          <InfoRow icon="car-outline" label="Parking" value={place.parking == null ? null : place.parking ? 'Available' : 'No parking'} />
          <InfoRow icon="people-outline" label="Max people" value={place.maxPeople ? String(place.maxPeople) : null} />
          <InfoRow icon="document-text-outline" label="Shooting rules" value={place.rules} />
          <InfoRow icon="checkbox-outline" label="Terms" value={terms || null} />
          <InfoRow
            icon="location-outline"
            label="Location"
            value={place.exactLocationVisible ? 'Exact location shown on map' : 'Approximate area — the owner shares the exact address after confirming'}
          />
        </Section>

        <View style={{ gap: spacing.sm, marginTop: spacing.xl }}>
          <WhatsAppButton number={place.whatsapp} message={whatsappMessage.place(place.name)} />
          {place.isRental ? (
            <Button
              title="Send inquiry"
              icon="mail-outline"
              variant={place.whatsapp ? 'secondary' : 'primary'}
              onPress={() => router.push({ pathname: '/request/new', params: { kind: 'location', id: place.id } })}
            />
          ) : null}
          {place.exactLocationVisible ? <Button title="Get directions" icon="navigate-outline" variant={place.isRental ? 'secondary' : 'primary'} onPress={directions} /> : null}
          <InstagramButton username={place.instagram} />
          <Button
            title="Share"
            icon="share-outline"
            variant="secondary"
            onPress={() => Share.share({ message: `${place.name} (${place.region}) on SnapSpotter` })}
          />
        </View>
      </View>
    </Screen>
  );
}
