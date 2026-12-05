import { router } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { RequestRow } from '../../src/components/RequestRow';
import { Badge, Button, Card, Empty, Muted, Row, Screen, Section, formatPrice } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import type { ListingStatus } from '../../src/types';
import { Photo } from '../../src/components/Photo';
import { t, tOpt } from '../../src/i18n';
import { placeThumb } from '../../src/lib/images';
import { placeName } from '../../src/lib/localized';

const STATUS: Record<ListingStatus, { label: string; color: string }> = {
  draft: { label: t('location_mine.draft'), color: colors.textMuted },
  under_review: { label: t('location_mine.under_review'), color: colors.warning },
  live: { label: t('location_mine.live'), color: colors.success },
  paused: { label: t('location_mine.paused'), color: colors.info },
};

export default function MyLocations() {
  const store = useStore();
  const mine = store.myLocations;
  const ids = new Set(mine.map((l) => l.id));
  const requests = store.requests.filter((r) => r.kind === 'location' && ids.has(r.targetId) && r.direction === 'received');

  return (
    <Screen edges={[]}>
      <Button title={t('location_mine.add_a_location')} icon="add" onPress={() => router.push('/location/new')} />
      {mine.length === 0 ? (
        <Empty icon="home-outline" title={t('location_mine.no_locations_yet')} text={t('location_mine.list_your_house_apartment_villa')} />
      ) : (
        <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
          {mine.map((l) => (
            <Card key={l.id}>
              <Row>
                <Photo uri={placeThumb(l.images[0])} thumb style={{ width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.surface }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={font.h3}>{placeName(l)}</Text>
                  <Muted>
                    {tOpt(l.region)} · {formatPrice(l.price)}
                  </Muted>
                  <Badge label={STATUS[l.status].label} color={STATUS[l.status].color} />
                </View>
              </Row>
              <Row style={{ marginTop: spacing.md }}>
                <Button title={t('location_mine.edit')} small variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/location/new', params: { id: l.id } })} />
                {l.status === 'live' ? (
                  <Button title={t('location_mine.pause')} small variant="secondary" style={{ flex: 1 }} onPress={() => store.setLocationStatus(l.id, 'paused')} />
                ) : l.status === 'paused' ? (
                  <Button title={t('location_mine.resume')} small style={{ flex: 1 }} onPress={() => store.setLocationStatus(l.id, 'live')} />
                ) : null}
                {l.status === 'live' ? <Button title={t('location_mine.view')} small variant="secondary" style={{ flex: 1 }} onPress={() => router.push(`/place/${l.id}`)} /> : null}
                {l.status === 'live' ? <Button title={t('location_mine.stats')} small variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/pro/stats', params: { kind: 'place', id: l.id } })} /> : null}
              </Row>
            </Card>
          ))}
        </View>
      )}

      <Section title={t('location_mine.rental_requests')}>
        {requests.length ? requests.map((r) => <RequestRow key={r.id} r={r} />) : <Muted>{t('location_mine.requests_for_your_places_will')}</Muted>}
      </Section>
    </Screen>
  );
}
